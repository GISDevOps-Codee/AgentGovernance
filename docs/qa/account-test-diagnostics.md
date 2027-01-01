# QA for account test diagnostics

Scope is limited to Rust tests in the Impeccable account crate. User-facing login and logout messages and credential handling must remain unchanged.

| Case | Procedure | Expected result |
| --- | --- | --- |
| AC1. Preserve account behavior | From external-skills/impeccable run `cargo test --locked -p impeccable-account --lib`. Check sign-in guidance, logout with locked Keychain, file-backed revocation, cleanup and UUID format. | Existing success and failure conditions still pass. |
| AC2. Keep failure output private | In a disposable test harness, substitute a unique synthetic marker into captured output, fallback token, error results and repository ID. Force each changed assertion to fail. Capture stdout and stderr with backtraces off. | All 13 assertions fail as intended, identify the failing expectation and omit the marker. |
| AC3. Confirm scope | Compare the three Rust files against main. Run the root test suite and review the next main-branch Rust analysis. | Only test assertions changed. Confirm alert status separately after merge. |

Local failure-injection check passed for all 13 assertions. Post-merge Rust alert verification is pending. Use only synthetic inputs for diagnostics and retain no raw account data in reports.
