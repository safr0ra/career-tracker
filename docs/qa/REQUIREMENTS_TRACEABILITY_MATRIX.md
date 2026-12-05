# Requirements Traceability Matrix — Phase 9

Maps primary requirements / stories to test case IDs in `TEST_CASES.md` and automated suites.

| Requirement / Story | Description (short) | Test cases | Automation |
|---------------------|---------------------|------------|------------|
| US-01 / FR create app | Create application | TC-FUN-001, TC-NEG-* validation | `applications.spec.js`, `domain.test.js` |
| US-02 | Edit / status update | TC-FUN-002, TC-REG-* | `applications.spec.js`, `kanban.spec.js` |
| US-03 | Search / filter / sort | TC-FUN-003, TC-FUN-004, TC-BVA-* | `applications.spec.js`, `domain.test.js` |
| US-04 | Delete application | TC-FUN-005 | `applications.spec.js` |
| US-05 | Kanban | TC-FUN-010…, TC-INT-* | `kanban.spec.js` |
| US-07 / US-08 | Companies / Contacts | TC-FUN-020…, TC-INT-* | `companies-contacts.spec.js` |
| US-09 / US-10 | Calendar / follow-ups | TC-FUN-030… | `calendar.spec.js` |
| US-11 | Analytics | TC-FUN-040…, TC-PERF-* | `analytics.spec.js`, `analytics.test.js` |
| US-12 | Theme | TC-FUN-050, TC-A11Y-* | `settings-import-export.spec.js` |
| US-13 | JSON backup/restore | TC-FUN-060…, TC-SEC-* | `settings-import-export.spec.js`, `import-export.test.js` |
| US-14 | CSV import/export | TC-FUN-070…, TC-SEC-CSV | `settings-import-export.spec.js`, `import-export.test.js` |
| US-15 | Demo mode | TC-FUN-080… | `settings-import-export.spec.js`, `import-export.test.js` |
| US-16 | Reset / delete data | TC-FUN-085…, TC-NEG-* | `settings-import-export.spec.js` |
| NFR Security | XSS, URLs, injection | TC-SEC-001… | `security.test.js`, `a11y-security.spec.js` |
| NFR Performance | Large datasets | TC-PERF-001… | `performance.test.js`, `perf:seed` |
| NFR Accessibility | Labels, keyboard, focus | TC-A11Y-001… | `a11y-security.spec.js` (partial) |
| NFR Compatibility | Viewports / browsers | TC-COMPAT-001… | Smoke + mobile drawer; Firefox/WebKit optional |

**Note:** Matrix links are primary; many cases cover multiple requirements. Cases still marked `Not Run` in the catalog remain manual unless listed under Automation.
