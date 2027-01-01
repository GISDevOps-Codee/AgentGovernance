# QA for Caveman Pi provider detection

Run `npm test` from `external-skills/caveman/packages/pi-extension` with the pinned SDK dependencies installed. The provider tests use synthetic models and local request capture. No live API keys are needed.

| Case | Test | Expected behavior |
| --- | --- | --- |
| AC1 | Run the provider-hosts cases with provider text in a path, query, user information, unrelated domain or malformed URL. | A generic relay keeps generic defaults and does not require provider attribution headers. |
| AC2 | Run the recognized host cases, including uppercase DeepSeek with a port and both Moonshot regions. | Supported endpoints get the expected compatibility defaults. Only api.moonshot.ai and api.moonshot.cn trigger automatic Moonshot recognition. |
| AC3 | Check explicit provider IDs and compatibility overrides on a relay. Run the existing SDK payload tests. | Explicit settings remain effective. Supported aliases retain their serialized request bodies and headers. |
| AC4 | After merge, check the JavaScript/TypeScript analysis on the new main commit and review the provider-compat.ts alerts. | Record individual alert outcomes separately from workflow success. |

For custom relay URLs that previously relied on a provider name in the path, configure the provider ID or explicit compatibility options. The change concerns compatibility defaults and attribution checks. It does not authorize network destinations.
