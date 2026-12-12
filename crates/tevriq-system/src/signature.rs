//! Authenticode signature verification for embedded and catalog signatures.
//!
//! Most built-in Windows binaries (e.g. `notepad.exe`, `svchost.exe`) carry no
//! embedded signature; their hashes are listed in signed security catalogs
//! under `System32\CatRoot`. Checking only embedded signatures would wrongly
//! report them as unsigned, so we fall back to a catalog lookup.
//!
//! Revocation is **not** checked online: Tevriq stays offline by default, and
//! online revocation would contact certificate servers for every file.
//! Cached revocation data already on the machine is still honored.

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::SystemTime;

use tevriq_core::system::SignatureInfo;

/// Thread-safe memoization of signature results, keyed on path, size, and
/// modification time so a replaced file is always re-verified.
#[derive(Debug, Default)]
pub struct SignatureCache {
    entries: Mutex<HashMap<CacheKey, SignatureInfo>>,
}

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
struct CacheKey {
    path: PathBuf,
    len: u64,
    modified: Option<SystemTime>,
}

impl SignatureCache {
    pub fn new() -> Self {
        Self::default()
    }

    /// Verifies `path`, reusing a previous result if the file is unchanged.
    pub fn verify(&self, path: &Path) -> SignatureInfo {
        let Ok(meta) = std::fs::metadata(path) else {
            return SignatureInfo::unavailable();
        };
        let key = CacheKey {
            path: PathBuf::from(path.as_os_str().to_ascii_lowercase()),
            len: meta.len(),
            modified: meta.modified().ok(),
        };
        if let Some(hit) = self.entries.lock().ok().and_then(|m| m.get(&key).cloned()) {
            return hit;
        }
        let info = verify_file(path);
        if let Ok(mut map) = self.entries.lock() {
            map.insert(key, info.clone());
        }
        info
    }
}

#[cfg(windows)]
pub use imp::verify_file;

#[cfg(not(windows))]
pub fn verify_file(_path: &Path) -> SignatureInfo {
    SignatureInfo::unavailable()
}

#[cfg(windows)]
mod imp {
    use std::ffi::c_void;
    use std::fs::File;
    use std::os::windows::ffi::OsStrExt;
    use std::os::windows::io::AsRawHandle;
    use std::path::Path;

    use tevriq_core::system::{SignatureInfo, SignatureKind, SignatureStatus};
    use windows::Win32::Foundation::{
        HANDLE, HWND, TRUST_E_NOSIGNATURE, TRUST_E_PROVIDER_UNKNOWN, TRUST_E_SUBJECT_FORM_UNKNOWN,
    };
    use windows::Win32::Security::Cryptography::CERT_NAME_SIMPLE_DISPLAY_TYPE;
    use windows::Win32::Security::Cryptography::Catalog::{
        CATALOG_INFO, CryptCATAdminAcquireContext2, CryptCATAdminCalcHashFromFileHandle2,
        CryptCATAdminEnumCatalogFromHash, CryptCATAdminReleaseCatalogContext,
        CryptCATAdminReleaseContext, CryptCATCatalogInfoFromContext,
    };
    use windows::Win32::Security::Cryptography::CertGetNameStringW;
    use windows::Win32::Security::WinTrust::{
        WINTRUST_ACTION_GENERIC_VERIFY_V2, WINTRUST_CATALOG_INFO, WINTRUST_DATA, WINTRUST_DATA_0,
        WINTRUST_FILE_INFO, WTD_CACHE_ONLY_URL_RETRIEVAL, WTD_CHOICE_CATALOG, WTD_CHOICE_FILE,
        WTD_REVOKE_NONE, WTD_STATEACTION_CLOSE, WTD_STATEACTION_VERIFY, WTD_UI_NONE,
        WTHelperGetProvSignerFromChain, WTHelperProvDataFromStateData, WinVerifyTrust,
    };
    use windows::core::{GUID, HRESULT, PCWSTR, w};

    fn wide(s: &std::ffi::OsStr) -> Vec<u16> {
        s.encode_wide().chain(std::iter::once(0)).collect()
    }

    /// Verifies a file's signature, trying the embedded signature first and
    /// then the system security catalogs.
    pub fn verify_file(path: &Path) -> SignatureInfo {
        let Ok(file) = File::open(path) else {
            return SignatureInfo::unavailable();
        };
        let path_w = wide(path.as_os_str());

        let embedded = verify_embedded(&path_w, &file);
        let no_embedded = [
            TRUST_E_NOSIGNATURE,
            TRUST_E_SUBJECT_FORM_UNKNOWN,
            TRUST_E_PROVIDER_UNKNOWN,
        ]
        .contains(&embedded.0);

        if !no_embedded {
            return SignatureInfo {
                status: if embedded.0.is_ok() {
                    SignatureStatus::Valid
                } else {
                    SignatureStatus::Invalid
                },
                signer: embedded.1,
                kind: Some(SignatureKind::Embedded),
            };
        }

        match verify_catalog(&path_w, &file) {
            Some((hr, signer)) => SignatureInfo {
                status: if hr.is_ok() {
                    SignatureStatus::Valid
                } else {
                    SignatureStatus::Invalid
                },
                signer,
                kind: Some(SignatureKind::Catalog),
            },
            None => SignatureInfo::unsigned(),
        }
    }

    fn base_trust_data() -> WINTRUST_DATA {
        WINTRUST_DATA {
            cbStruct: u32::try_from(size_of::<WINTRUST_DATA>()).unwrap_or(0),
            dwUIChoice: WTD_UI_NONE,
            fdwRevocationChecks: WTD_REVOKE_NONE,
            dwStateAction: WTD_STATEACTION_VERIFY,
            dwProvFlags: WTD_CACHE_ONLY_URL_RETRIEVAL,
            ..Default::default()
        }
    }

    /// Runs `WinVerifyTrust`, extracts the signer name, and always releases
    /// the verification state.
    fn run_verify(data: &mut WINTRUST_DATA) -> (HRESULT, Option<String>) {
        let mut action: GUID = WINTRUST_ACTION_GENERIC_VERIFY_V2;
        // SAFETY: `data` is fully initialized and every pointer it contains
        // outlives this call (they borrow from the caller's stack frame).
        let hr = HRESULT(unsafe {
            WinVerifyTrust(
                HWND::default(),
                &raw mut action,
                std::ptr::from_mut(data).cast::<c_void>(),
            )
        });
        let signer = signer_name(data.hWVTStateData);

        data.dwStateAction = WTD_STATEACTION_CLOSE;
        // SAFETY: closing the state handle returned by the verify call above.
        unsafe {
            WinVerifyTrust(
                HWND::default(),
                &raw mut action,
                std::ptr::from_mut(data).cast::<c_void>(),
            );
        }
        (hr, signer)
    }

    fn signer_name(state: HANDLE) -> Option<String> {
        if state.is_invalid() || state.0.is_null() {
            return None;
        }
        // SAFETY: `state` is a live WinVerifyTrust state handle; the returned
        // structures are owned by it and only read before it is closed. Every
        // pointer is null-checked before being dereferenced.
        unsafe {
            let prov = WTHelperProvDataFromStateData(state);
            if prov.is_null() {
                return None;
            }
            let sgnr = WTHelperGetProvSignerFromChain(prov, 0, false, 0);
            if sgnr.is_null() || (*sgnr).csCertChain == 0 || (*sgnr).pasCertChain.is_null() {
                return None;
            }
            let cert = (*(*sgnr).pasCertChain).pCert;
            if cert.is_null() {
                return None;
            }
            let mut buf = [0u16; 256];
            let len =
                CertGetNameStringW(cert, CERT_NAME_SIMPLE_DISPLAY_TYPE, 0, None, Some(&mut buf));
            let len = usize::try_from(len).ok()?.saturating_sub(1);
            (len > 0).then(|| String::from_utf16_lossy(&buf[..len]))
        }
    }

    fn verify_embedded(path_w: &[u16], file: &File) -> (HRESULT, Option<String>) {
        let mut file_info = WINTRUST_FILE_INFO {
            cbStruct: u32::try_from(size_of::<WINTRUST_FILE_INFO>()).unwrap_or(0),
            pcwszFilePath: PCWSTR(path_w.as_ptr()),
            hFile: HANDLE(file.as_raw_handle()),
            pgKnownSubject: std::ptr::null_mut(),
        };
        let mut data = WINTRUST_DATA {
            dwUnionChoice: WTD_CHOICE_FILE,
            Anonymous: WINTRUST_DATA_0 {
                pFile: &raw mut file_info,
            },
            ..base_trust_data()
        };
        run_verify(&mut data)
    }

    /// RAII wrapper for a catalog admin context.
    struct CatAdmin(isize);
    impl Drop for CatAdmin {
        fn drop(&mut self) {
            // SAFETY: releasing a context acquired by CryptCATAdminAcquireContext2.
            unsafe {
                let _ = CryptCATAdminReleaseContext(self.0, 0);
            }
        }
    }

    /// RAII wrapper for a catalog info context.
    struct CatInfo<'a>(&'a CatAdmin, isize);
    impl Drop for CatInfo<'_> {
        fn drop(&mut self) {
            // SAFETY: releasing a catalog context obtained from the same admin context.
            unsafe {
                let _ = CryptCATAdminReleaseCatalogContext(self.0.0, self.1, 0);
            }
        }
    }

    fn verify_catalog(path_w: &[u16], file: &File) -> Option<(HRESULT, Option<String>)> {
        // Modern catalogs use SHA-256; older ones SHA-1.
        for algorithm in [w!("SHA256"), w!("SHA1")] {
            if let Some(result) = verify_catalog_with(path_w, file, algorithm) {
                return Some(result);
            }
        }
        None
    }

    fn verify_catalog_with(
        path_w: &[u16],
        file: &File,
        algorithm: PCWSTR,
    ) -> Option<(HRESULT, Option<String>)> {
        let handle = HANDLE(file.as_raw_handle());
        let mut raw_admin = 0isize;
        // SAFETY: out-pointer to a local; other parameters are optional/null.
        unsafe { CryptCATAdminAcquireContext2(&raw mut raw_admin, None, algorithm, None, None) }
            .ok()?;
        let admin = CatAdmin(raw_admin);

        let mut hash_len = 0u32;
        // SAFETY: first call queries the required buffer size.
        unsafe {
            let _ = CryptCATAdminCalcHashFromFileHandle2(
                admin.0,
                handle,
                &raw mut hash_len,
                None,
                None,
            );
        }
        if hash_len == 0 {
            return None;
        }
        let mut hash = vec![0u8; hash_len as usize];
        // SAFETY: `hash` has exactly `hash_len` bytes as reported above.
        unsafe {
            CryptCATAdminCalcHashFromFileHandle2(
                admin.0,
                handle,
                &raw mut hash_len,
                Some(hash.as_mut_ptr()),
                None,
            )
        }
        .ok()?;

        // SAFETY: `hash` is a valid slice; no previous catalog context.
        let raw_info = unsafe { CryptCATAdminEnumCatalogFromHash(admin.0, &hash, None, None) };
        if raw_info == 0 {
            return None;
        }
        let info = CatInfo(&admin, raw_info);

        let mut catalog = CATALOG_INFO {
            cbStruct: u32::try_from(size_of::<CATALOG_INFO>()).unwrap_or(0),
            ..Default::default()
        };
        // SAFETY: `catalog` is a properly sized out-structure.
        unsafe { CryptCATCatalogInfoFromContext(info.1, &raw mut catalog, 0) }.ok()?;

        let member_tag: Vec<u16> = hash
            .iter()
            .fold(String::with_capacity(hash.len() * 2), |mut acc, b| {
                use std::fmt::Write;
                let _ = write!(acc, "{b:02X}");
                acc
            })
            .encode_utf16()
            .chain(std::iter::once(0))
            .collect();

        let mut cat_info = WINTRUST_CATALOG_INFO {
            cbStruct: u32::try_from(size_of::<WINTRUST_CATALOG_INFO>()).unwrap_or(0),
            pcwszCatalogFilePath: PCWSTR(catalog.wszCatalogFile.as_ptr()),
            pcwszMemberTag: PCWSTR(member_tag.as_ptr()),
            pcwszMemberFilePath: PCWSTR(path_w.as_ptr()),
            hMemberFile: handle,
            pbCalculatedFileHash: hash.as_mut_ptr(),
            cbCalculatedFileHash: hash_len,
            hCatAdmin: admin.0,
            ..Default::default()
        };
        let mut data = WINTRUST_DATA {
            dwUnionChoice: WTD_CHOICE_CATALOG,
            Anonymous: WINTRUST_DATA_0 {
                pCatalog: &raw mut cat_info,
            },
            ..base_trust_data()
        };
        let result = run_verify(&mut data);
        drop(info);
        Some(result)
    }
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;
    use tevriq_core::system::{SignatureKind, SignatureStatus};

    fn system32(file: &str) -> PathBuf {
        let windir = std::env::var("WINDIR").unwrap_or_else(|_| r"C:\Windows".into());
        PathBuf::from(windir).join("System32").join(file)
    }

    #[test]
    fn catalog_signed_system_binary_is_valid() {
        // notepad.exe / svchost.exe are catalog-signed on supported Windows builds.
        let info = verify_file(&system32("svchost.exe"));
        assert_eq!(info.status, SignatureStatus::Valid, "{info:?}");
        assert!(
            info.signer
                .as_deref()
                .is_some_and(|s| s.contains("Microsoft")),
            "{info:?}"
        );
    }

    #[test]
    fn embedded_signature_is_detected() {
        let info = verify_file(&system32("ntoskrnl.exe"));
        assert_eq!(info.status, SignatureStatus::Valid, "{info:?}");
    }

    #[test]
    fn plain_file_is_unsigned() {
        let dir = std::env::temp_dir().join(format!("tevriq-sig-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("plain.exe");
        std::fs::write(&path, b"MZ not really a program").unwrap();
        let info = verify_file(&path);
        std::fs::remove_dir_all(&dir).ok();
        assert_eq!(info.status, SignatureStatus::Unsigned, "{info:?}");
    }

    #[test]
    fn missing_file_is_unavailable() {
        let info = verify_file(Path::new(r"C:\definitely\not\here.exe"));
        assert_eq!(info.status, SignatureStatus::Unavailable);
    }

    #[test]
    fn cache_returns_same_result() {
        let cache = SignatureCache::new();
        let p = system32("svchost.exe");
        assert_eq!(cache.verify(&p), cache.verify(&p));
        let kind = cache.verify(&p).kind;
        assert!(matches!(
            kind,
            Some(SignatureKind::Catalog | SignatureKind::Embedded)
        ));
    }
}
