# rakuden-ems-autofill

A Chrome extension that fills Japan Post's EMS form on
[International Mail My Page](https://www.int-mypage.post.japanpost.jp/mypage/M010000.do)
(国際郵便マイページサービス, PC version) from the store's confirmed customs declarations. It fills the
screen in front of you and stops: staff check each page and click "next" themselves. It never
submits a form.

It is proposal 5 of the store's EMS plan (`my-medusa-store/docs/requirements-gap-and-plan.md`,
section 5) and reads what the store backend already produces for the EMS entry sheet.

## How it works

| Part | File | Job |
| --- | --- | --- |
| Side panel | `entrypoints/sidepanel/` | Lists orders waiting to ship, loads the chosen one, runs "fill" and "scan" on the current tab |
| Admin client | `lib/admin-api.ts` | `GET /admin/shipping-queue` and `GET /admin/orders/:id/declaration` |
| Shipment rules | `lib/shipment.ts`, `lib/form-text.ts` | Which declarations may be shipped; text as Japan Post accepts it |
| Content script | `entrypoints/ems.content.ts` | Runs on My Page; answers the side panel's "scan" and "fill" requests |
| Field map | `lib/ems-screens.ts` | For each My Page screen, which control gets which value. **Empty until the screens are scanned** |
| Filling, scanning | `lib/fill.ts`, `lib/field-scan.ts` | Set values the way typing does; list a screen's controls |

Filling a page:

```
side panel ── fetch (admin session cookie) ──► store admin: confirmed declaration
     │
     └─ tabs.sendMessage({ type: 'fill', shipment }) ──► ems.content.ts ──► fillScreen()
                                                          screen id from <form id="M…">
                                                          → rules in lib/ems-screens.ts
```

**Signing in.** The extension uses the admin session of whoever is signed in to
`https://riyan2.raku-den.net/app` in the same Chrome profile. It stores no API key, and the admin
sees each request as that staff member.

**Rules.**

- Only a confirmed declaration is filled. A draft can still change and has no gross weight.
  The rule is that $\operatorname{toShipment}(r)$ is defined $\iff r.\texttt{declaration} \neq \texttt{null}$.
- My Page takes Latin letters only. Full-width letters and digits are filled half-width (NFKC).
  Any other non-Latin field, such as an address typed in Chinese, is flagged in the panel. The
  declaration is a snapshot, so after correcting the address in the admin, confirm the
  declaration again.
- `lib/declaration.ts` copies the backend's response types. Change them together.

## Develop

```bash
pnpm install
pnpm dev       # opens Chrome with the extension; the profile in .wxt/chrome-data keeps logins
pnpm test      # unit tests (Vitest; DOM tests run in happy-dom)
pnpm compile   # type check
pnpm build     # .output/chrome-mv3: load it unpacked in chrome://extensions
```

On the first `pnpm dev`, sign in to the admin and to My Page in the Chrome window it opens.
To work against a local backend, set `ADMIN_URL` in `lib/config.ts` to `http://localhost:9000`.

## Adding a My Page screen to the field map

1. Open the screen in My Page, open the side panel (toolbar icon), and click **扫描字段**. The
   screen's controls are copied as JSON: names, labels, length limits, select options and inline
   handlers. Nothing typed in the page is copied, and neither is the session or the CSRF token.
2. Add an `EmsScreen` to `lib/ems-screens.ts` with one `FieldRule` per control to fill, keyed by
   the control's `name`.
3. Watch the scan's `onchange` entries. A handler that calls `submitCommand(...)` reloads the
   page, so fill that control last or by hand.
4. Add a test in `lib/fill.test.ts` for any value that needs converting, such as a country code
   to My Page's option value.
