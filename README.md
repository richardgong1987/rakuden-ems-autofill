# rakuden-ems-autofill

A Chrome extension that fills Japan Post's EMS form on
[International Mail My Page](https://www.int-mypage.post.japanpost.jp/mypage/M010000.do)
(国際郵便マイページサービス, PC version) from the store's customs declarations. It fills the
screen in front of you and stops: staff check each page and click "next" themselves. It never
submits a form, and never registers a shipment. Once Japan Post has printed the label, it
uploads the label PDF to the store's admin, which keeps it in private storage for audit.

Staff install and use it as described in [the staff guide](docs/staff-guide.zh-CN.md) (Chinese).

It is proposal 5 of the store's EMS plan (`my-medusa-store/docs/requirements-gap-and-plan.md`,
section 5) and reads what the store backend already produces for the EMS entry sheet.

## How it works

| Part | File | Job |
| --- | --- | --- |
| Side panel | `entrypoints/sidepanel/` | Loads an order (from the admin order page in the current tab, or the queue), or takes the orders ticked in the admin's order list one after another, runs "fill" and "scan" on the current tab, uploads the label |
| Admin client | `lib/admin-api.ts` | `GET /admin/shipping-queue`, `GET /admin/order-list-details`, `GET /admin/orders/:id/declaration`, `POST /admin/orders/:id/ems-labels`, the order id in an admin order page's URL, the ticked orders in the order list's |
| Order batch | `lib/order-batch.ts`, `entrypoints/sidepanel/use-order-batch.ts` | Which ticked orders still need a label, and which comes next |
| Shipment rules | `lib/shipment.ts`, `lib/form-text.ts` | What a shipment is filled from; text as Japan Post accepts it |
| Content script | `entrypoints/ems.content.ts` | Runs on My Page; answers the side panel's "scan", "fill" and "find the label PDF" requests |
| Label PDF | `lib/label-pdf.ts` | Finds the PDF on My Page's print page, reads its EMS number, fetches it |
| Field map | `lib/ems-screens.ts` | For each My Page screen, which control gets which value, and what staff do next |
| Filling, scanning | `lib/fill.ts`, `lib/field-scan.ts` | Set values the way typing does; list a screen's controls |

Filling a page:

```
side panel ── fetch (admin session cookie) ──► store admin: the order's declaration
     │
     └─ tabs.sendMessage({ type: 'fill', shipment }) ──► ems.content.ts ──► fillScreen()
                                                          screen id from <form id="M…">
                                                          → rules in lib/ems-screens.ts
```

**Several orders.** The admin's order list keeps its ticks in its address
(`/app/orders?selected=order_a,order_b`). **载入勾选的订单** reads them from the current tab,
leaves out those not waiting to ship, and chooses the first without a label. Each upload then
chooses the next one. Only the order ids are stored: whether an order has a label is asked of
the admin, so a batch goes on after the panel is closed. Filling and registering stay as below,
one screen and one order at a time.

**Signing in.** The extension uses the admin session of whoever is signed in to
`https://riyan2.raku-den.net/app` in the same Chrome profile. It stores no API key, and the admin
sees each request as that staff member.

**Shipping an order.** Open the order in the admin, click **载入当前订单页** in the side panel,
then in My Page go to Create New Labels and click **填写此页** on each screen:

| Screen | Step | Filled from the declaration |
| --- | --- | --- |
| M060000 → M060105 | ① Sender | name, address, postal code, prefecture, phone (or pick it from the address book) |
| M060400 → M060505 | ② Recipient | country, name (and company), address, state, postal code, phone |
| M060800 | ③ Contents | EMS (Goods); the next item not yet added; E-commerce goods; total value |
| M060900 | ④ Shipping information | gross weight, Commercial terms, order number as invoice and reference number |
| M061000 | ⑤ Confirm | nothing: staff check it and click Register Shipment |

Each item on ③ is added with its row's Confirm button, which reloads the page, so that screen
is filled once per item. The dangerous-goods statement on ③ is the sender's own and is left
for staff to tick.

**Keeping the label.** After registering, My Page shows the label PDF in a frame of its print
page, from `/mypage/DOWNLOAD?pdf=<print time><EMS number><random>.pdf`. With that page open,
**读取此页面单** finds the PDF (or takes the tab's own address when the tab shows only the PDF,
where no content script runs), fetches it with the My Page session and shows its EMS number
beside the chosen order. **上传到后台** then posts it to `POST /admin/orders/:id/ems-labels`. Two
clicks on purpose: the backend keeps a label for one order only and never deletes one, so the
pair is checked first. The backend's side is in `my-medusa-store/docs/ems-labels.md`.

```
side panel ── tabs.sendMessage({ type: 'findLabelPdf' }) ──► ems.content.ts: iframe[src*="DOWNLOAD?pdf="]
     ├─ fetch (My Page session) ──► the PDF, checked to start with %PDF-
     └─ fetch (admin session, multipart: file, tracking_number) ──► store admin ──► private S3 bucket
```

**Rules.**

- A confirmed declaration is filled with its gross weight. A draft is filled too, so an order
  can go out before its declaration is complete: the panel lists what the draft lacks and the
  gross weight is left empty:

  $$\operatorname{grossWeight}(d) = \begin{cases} w & d \text{ confirmed, weighed at } w \\ \text{empty} & d \text{ a draft} \end{cases}$$

- My Page takes Latin letters. Full-width letters and digits are filled half-width (NFKC). The
  recipient's name and address may be in Chinese when the destination is Chinese-speaking
  (CN, HK, MO, TW), as My Page itself says; any other non-Latin field is flagged in the panel.
  The declaration is a snapshot, so after correcting the address in the admin, load the order
  again. The backend's EMS entry sheet (`src/lib/declaration/print.ts`) applies the same rule.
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

## Releases

`.github/workflows/build.yml` tests and packages every push and pull request. A push to `main`
also publishes a GitHub release `v0.0.<run number>` with the zip, so staff always get the newest
build from one link:

<https://github.com/richardgong1987/rakuden-ems-autofill/releases/latest/download/rakuden-ems-autofill-chrome.zip>

Staff load it unpacked, and an unpacked extension never updates itself: the side panel compares
its version with the latest release (`lib/updates.ts`) and offers the download when it is behind.
For updates without staff doing anything, publish it to the Chrome Web Store as an unlisted item;
the workflow can then upload each build there instead.

## Adding a My Page screen to the field map

1. Open the screen in My Page, open the side panel (toolbar icon), and click **扫描字段**. The
   screen's controls are copied as JSON: names, labels, length limits, select options and inline
   handlers. Nothing typed in the page is copied, and neither is the session or the CSRF token.
2. Add an `EmsScreen` to `lib/ems-screens.ts`: `values` returns one entry per control to fill,
   keyed by the control's `name`, in the order to fill them. A choice the page makes with a
   button instead of a control goes in `clicks`, by the button's id.
3. Watch the scan's `onchange` entries. A handler that calls `submitCommand(...)` reloads the
   page, so fill that control last or by hand.
4. Add a test in `lib/ems-screens.test.ts` for any value that needs converting or choosing, such
   as which item a screen fills next.
