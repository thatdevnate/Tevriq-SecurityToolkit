//! Active TCP/UDP sockets and their owning processes, via the IP Helper API.

use std::collections::HashMap;
use std::hash::BuildHasher;
use std::net::IpAddr;

use tevriq_core::system::{AddressScope, ConnectionInfo, Protocol, TcpState};

/// A socket before it is joined with process information.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RawConnection {
    pub protocol: Protocol,
    pub local: IpAddr,
    pub local_port: u16,
    pub remote: Option<(IpAddr, u16)>,
    pub state: Option<TcpState>,
    pub pid: u32,
}

/// Maps the `MIB_TCP_STATE` numeric values to [`TcpState`].
pub fn tcp_state(value: u32) -> TcpState {
    match value {
        1 => TcpState::Closed,
        2 => TcpState::Listen,
        3 => TcpState::SynSent,
        4 => TcpState::SynReceived,
        5 => TcpState::Established,
        6 => TcpState::FinWait1,
        7 => TcpState::FinWait2,
        8 => TcpState::CloseWait,
        9 => TcpState::Closing,
        10 => TcpState::LastAck,
        11 => TcpState::TimeWait,
        12 => TcpState::DeleteTcb,
        _ => TcpState::Unknown,
    }
}

/// Classifies an address by reachability.
pub fn address_scope(addr: IpAddr) -> AddressScope {
    let addr = match addr {
        IpAddr::V6(v6) => v6.to_ipv4_mapped().map_or(addr, IpAddr::V4),
        v4 @ IpAddr::V4(_) => v4,
    };
    if addr.is_unspecified() {
        return AddressScope::Unspecified;
    }
    if addr.is_loopback() {
        return AddressScope::Loopback;
    }
    let private = match addr {
        IpAddr::V4(v4) => {
            let [a, b, ..] = v4.octets();
            v4.is_private()
                || v4.is_link_local()
                // 100.64.0.0/10 carrier-grade NAT
                || (a == 100 && (64..128).contains(&b))
        }
        IpAddr::V6(v6) => {
            let first = v6.segments()[0];
            // fc00::/7 unique local, fe80::/10 link-local
            (first & 0xfe00) == 0xfc00 || (first & 0xffc0) == 0xfe80
        }
    };
    if private {
        AddressScope::Private
    } else {
        AddressScope::Public
    }
}

/// Joins raw sockets with process names, paths, and verdicts.
pub fn enrich<S: BuildHasher>(
    raw: Vec<RawConnection>,
    processes: &HashMap<u32, (String, Option<String>, tevriq_core::Verdict), S>,
) -> Vec<ConnectionInfo> {
    raw.into_iter()
        .map(|c| {
            let process = processes.get(&c.pid);
            ConnectionInfo {
                protocol: c.protocol,
                ip_version: if c.local.is_ipv4() { 4 } else { 6 },
                local_address: c.local.to_string(),
                local_port: c.local_port,
                remote_address: c.remote.map(|(a, _)| a.to_string()),
                remote_port: c.remote.map(|(_, p)| p),
                remote_scope: c.remote.map(|(a, _)| address_scope(a)),
                state: c.state,
                pid: c.pid,
                process_name: process.map(|p| p.0.clone()),
                process_path: process.and_then(|p| p.1.clone()),
                process_verdict: process.map(|p| p.2),
            }
        })
        .collect()
}

#[cfg(windows)]
pub use imp::list_sockets;

#[cfg(not(windows))]
pub fn list_sockets() -> Result<Vec<RawConnection>, crate::SystemError> {
    Err(crate::SystemError::Unsupported)
}

#[cfg(windows)]
mod imp {
    use std::net::{IpAddr, Ipv4Addr, Ipv6Addr};

    use windows::Win32::Foundation::{ERROR_INSUFFICIENT_BUFFER, NO_ERROR};
    use windows::Win32::NetworkManagement::IpHelper::{
        GetExtendedTcpTable, GetExtendedUdpTable, MIB_TCP6TABLE_OWNER_PID, MIB_TCPTABLE_OWNER_PID,
        MIB_UDP6TABLE_OWNER_PID, MIB_UDPTABLE_OWNER_PID, TCP_TABLE_OWNER_PID_ALL,
        UDP_TABLE_OWNER_PID,
    };
    use windows::Win32::Networking::WinSock::{AF_INET, AF_INET6};

    use super::{RawConnection, tcp_state};
    use crate::SystemError;
    use tevriq_core::system::Protocol;

    /// Ports are stored in network byte order in the low 16 bits.
    fn port(raw: u32) -> u16 {
        u16::from_be((raw & 0xffff) as u16)
    }

    fn v4(raw: u32) -> IpAddr {
        IpAddr::V4(Ipv4Addr::from(raw.to_ne_bytes()))
    }

    /// Calls a size-negotiating IP Helper function until the buffer fits.
    /// Returns an 8-byte-aligned buffer holding the table.
    fn fetch(
        call: impl Fn(*mut core::ffi::c_void, &mut u32) -> u32,
    ) -> Result<Vec<u64>, SystemError> {
        let mut size = 0u32;
        let mut buf: Vec<u64> = Vec::new();
        for _ in 0..5 {
            let ptr = if buf.is_empty() {
                std::ptr::null_mut()
            } else {
                buf.as_mut_ptr().cast()
            };
            let code = call(ptr, &mut size);
            if code == NO_ERROR.0 {
                return Ok(buf);
            }
            if code != ERROR_INSUFFICIENT_BUFFER.0 {
                return Err(SystemError::Win32(code));
            }
            // The table can grow between calls; leave headroom.
            buf = vec![0u64; (size as usize).div_ceil(8) + 64];
            size = u32::try_from(buf.len() * 8).unwrap_or(u32::MAX);
        }
        Err(SystemError::Unavailable("socket table kept growing".into()))
    }

    /// Reads the rows of a `MIB_*TABLE_*` struct with a `dwNumEntries`
    /// header followed by a row array.
    ///
    /// # Safety
    /// `buf` must contain a table of type `T` written by the OS, and `rows`
    /// must extract a pointer to its first row.
    unsafe fn rows<T, R: Copy>(
        buf: &[u64],
        count: impl Fn(&T) -> u32,
        first: impl Fn(&T) -> *const R,
    ) -> Vec<R> {
        if buf.is_empty() {
            return Vec::new();
        }
        // SAFETY: guaranteed by the caller; the buffer is 8-byte aligned and
        // sized by the OS to hold `dwNumEntries` rows.
        unsafe {
            let table = &*buf.as_ptr().cast::<T>();
            std::slice::from_raw_parts(first(table), count(table) as usize).to_vec()
        }
    }

    fn tcp_table(buf: *mut core::ffi::c_void, size: &mut u32, family: u32) -> u32 {
        let buf = (!buf.is_null()).then_some(buf);
        // SAFETY: the OS writes at most `*size` bytes into `buf`, which
        // `fetch` sizes to its real capacity (or passes null to query).
        unsafe { GetExtendedTcpTable(buf, size, false, family, TCP_TABLE_OWNER_PID_ALL, 0) }
    }

    fn udp_table(buf: *mut core::ffi::c_void, size: &mut u32, family: u32) -> u32 {
        let buf = (!buf.is_null()).then_some(buf);
        // SAFETY: as for `tcp_table`.
        unsafe { GetExtendedUdpTable(buf, size, false, family, UDP_TABLE_OWNER_PID, 0) }
    }

    pub fn list_sockets() -> Result<Vec<RawConnection>, SystemError> {
        let mut out = Vec::new();
        let af4 = u32::from(AF_INET.0);
        let af6 = u32::from(AF_INET6.0);

        let tcp4 = fetch(|b, s| tcp_table(b, s, af4))?;
        // SAFETY: `tcp4` holds a MIB_TCPTABLE_OWNER_PID.
        for r in unsafe {
            rows::<MIB_TCPTABLE_OWNER_PID, _>(&tcp4, |t| t.dwNumEntries, |t| t.table.as_ptr())
        } {
            let state = tcp_state(r.dwState);
            out.push(RawConnection {
                protocol: Protocol::Tcp,
                local: v4(r.dwLocalAddr),
                local_port: port(r.dwLocalPort),
                remote: (state != tevriq_core::system::TcpState::Listen)
                    .then(|| (v4(r.dwRemoteAddr), port(r.dwRemotePort))),
                state: Some(state),
                pid: r.dwOwningPid,
            });
        }

        let tcp6 = fetch(|b, s| tcp_table(b, s, af6))?;
        // SAFETY: `tcp6` holds a MIB_TCP6TABLE_OWNER_PID.
        for r in unsafe {
            rows::<MIB_TCP6TABLE_OWNER_PID, _>(&tcp6, |t| t.dwNumEntries, |t| t.table.as_ptr())
        } {
            let state = tcp_state(r.dwState);
            out.push(RawConnection {
                protocol: Protocol::Tcp,
                local: IpAddr::V6(Ipv6Addr::from(r.ucLocalAddr)),
                local_port: port(r.dwLocalPort),
                remote: (state != tevriq_core::system::TcpState::Listen).then(|| {
                    (
                        IpAddr::V6(Ipv6Addr::from(r.ucRemoteAddr)),
                        port(r.dwRemotePort),
                    )
                }),
                state: Some(state),
                pid: r.dwOwningPid,
            });
        }

        let udp4 = fetch(|b, s| udp_table(b, s, af4))?;
        // SAFETY: `udp4` holds a MIB_UDPTABLE_OWNER_PID.
        for r in unsafe {
            rows::<MIB_UDPTABLE_OWNER_PID, _>(&udp4, |t| t.dwNumEntries, |t| t.table.as_ptr())
        } {
            out.push(RawConnection {
                protocol: Protocol::Udp,
                local: v4(r.dwLocalAddr),
                local_port: port(r.dwLocalPort),
                remote: None,
                state: None,
                pid: r.dwOwningPid,
            });
        }

        let udp6 = fetch(|b, s| udp_table(b, s, af6))?;
        // SAFETY: `udp6` holds a MIB_UDP6TABLE_OWNER_PID.
        for r in unsafe {
            rows::<MIB_UDP6TABLE_OWNER_PID, _>(&udp6, |t| t.dwNumEntries, |t| t.table.as_ptr())
        } {
            out.push(RawConnection {
                protocol: Protocol::Udp,
                local: IpAddr::V6(Ipv6Addr::from(r.ucLocalAddr)),
                local_port: port(r.dwLocalPort),
                remote: None,
                state: None,
                pid: r.dwOwningPid,
            });
        }

        Ok(out)
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn decodes_network_byte_order_port() {
            // Port 443 = 0x01BB, stored big-endian in the low word.
            assert_eq!(port(u32::from(0xBB01_u16)), 443);
        }

        #[test]
        fn lists_sockets_including_a_listener_we_open() {
            let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
            let our_port = listener.local_addr().unwrap().port();
            let sockets = list_sockets().unwrap();
            let ours = sockets
                .iter()
                .find(|s| s.local_port == our_port && s.protocol == Protocol::Tcp)
                .expect("our listener is listed");
            assert_eq!(ours.pid, std::process::id());
            assert_eq!(ours.state, Some(tevriq_core::system::TcpState::Listen));
            assert!(ours.remote.is_none());
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_tcp_states() {
        assert_eq!(tcp_state(2), TcpState::Listen);
        assert_eq!(tcp_state(5), TcpState::Established);
        assert_eq!(tcp_state(99), TcpState::Unknown);
    }

    #[test]
    fn classifies_address_scopes() {
        let s = |a: &str| address_scope(a.parse().unwrap());
        assert_eq!(s("127.0.0.1"), AddressScope::Loopback);
        assert_eq!(s("::1"), AddressScope::Loopback);
        assert_eq!(s("0.0.0.0"), AddressScope::Unspecified);
        assert_eq!(s("192.168.1.20"), AddressScope::Private);
        assert_eq!(s("10.0.0.5"), AddressScope::Private);
        assert_eq!(s("100.100.1.1"), AddressScope::Private);
        assert_eq!(s("fe80::1"), AddressScope::Private);
        assert_eq!(s("fd12::1"), AddressScope::Private);
        assert_eq!(s("8.8.8.8"), AddressScope::Public);
        assert_eq!(s("2606:4700::1111"), AddressScope::Public);
        assert_eq!(s("::ffff:192.168.0.1"), AddressScope::Private);
    }
}
