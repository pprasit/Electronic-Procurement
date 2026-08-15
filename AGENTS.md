# Prototype Instructions

Run the local server yourself and open the preview in the browser available to this environment. Do not give the user server-start instructions when you can run it.

Before making substantial visual changes, use the Product Design plugin's `get-context` skill when the visual source is unclear or no longer matches the current goal. When the user gives durable prototype-specific design feedback, preferences, or decisions, record them in `AGENTS.md`.

Editable floating windows expose Undo and Redo controls in their headers. Purchase workflow history spans all editable steps and covers request metadata, committee appointments, item-table edits, tax/overhead settings, merged-document selection, document headings, consideration results, and receiving checks. User-account and editable account-settings dialogs maintain their own local history. Read-only dialogs do not show inactive history controls; each control is disabled when its corresponding history stack is empty.

All application floating windows use the same 90vw by 90vh outer frame. Editable dialogs center a Thai-labelled segmented history control in the header: `ย้อนกลับ` and `ทำซ้ำ`; the close control remains independently aligned to the right.

The first purchase create/edit step keeps its controls in a centered, comfortable-width column even though the shared modal frame is 90vw. Its action bar spans and stays at the bottom edge of the floating window, with Save on the left and navigation actions on the right.

Whenever a workflow step has only a small amount of content, keep that content at its natural comfortable size and center it both horizontally and vertically in the available body area. Do not stretch sparse controls merely to fill the 90vw by 90vh modal; content that exceeds the available area may scroll while the footer remains fixed.

Pasted or browsed item images must always preserve their intrinsic aspect ratio in the fixed 128px preview. Center the image with balanced inset space and constrain it using auto dimensions plus max-width/max-height rather than stretching both dimensions to 100%.

The item-table viewport must preserve its vertical and horizontal scroll position through every edit and rerender, including native numeric spinner changes, tax/overhead updates, row additions/deletions, and Undo/Redo. Editing a lower row must never jump the table back to the first row.

When implementing from a selected generated mock, treat that image as the source of truth for layout, component anatomy, density, spacing, color, typography, visible content, and hierarchy.

The procurement workflow has five durable operational queues: newly created requests enter `รอหัวหน้างานตรวจสอบ`; reviewed requests move to `พร้อมนำไปซื้อ`; sent documents move to `อยู่ระหว่างพัสดุดำเนินการ`; returned procurement documents move to `พิจารณาผล`; and accepted results move to `การตรวจรับ`, which includes both `รอตรวจรับ` and `ตรวจรับแล้ว`. The main `รายการจัดซื้อ` view always shows every queue.

Each purchase persists a Thai government fiscal year. It is derived in the `Asia/Bangkok` timezone using the official October 1–September 30 cycle: fiscal year is the Buddhist Era year of the ending September (for example 1 Oct 2025–30 Sep 2026 is 2569). The purchase list shows the year under its document number and provides filters for fiscal years 2569–2573.

On first opening the purchase list, the fiscal-year filter defaults to the current Thai government fiscal year using that same Asia/Bangkok October–September rule. Users may then switch it to another year or all years.

User accounts are provisioned only by an Admin. The system bootstraps with one Admin, and an Admin may add either Standard Users or additional Admins. Self-registration is not available. At least one active Admin must remain.

When no user records exist, bypass Login and show the one-time first-Admin setup screen. The created account is always an Admin and is signed in immediately. Once any account exists, the setup screen must no longer be reachable through the normal application flow.

The step-2 item editor uses a near-full-screen modal with approximately 5% viewport margin. Item names are auto-growing multiline fields whose height advances in the same 46px rhythm as stacked specification controls, numeric and text controls start at a 40px control height, every column in an item row aligns to the top, images use fixed 128px square previews, totals are read-only inputs, and the specification list always maintains one trailing blank field automatically instead of exposing an add-spec button. A single click focuses the image target for Ctrl+V paste; a double-click opens the local file browser. When a populated image target is focused, Delete or Backspace removes its image.

The step-2 modal keeps a fixed-height action bar at its bottom; adding or removing item rows must never resize its Back and Save buttons. Only the clearly framed item-table region scrolls, and its column header remains visible while scrolling.

Pasting multiline plain text into any specification field splits non-empty lines into consecutive specification fields, preserving text around the active selection and keeping one trailing blank specification field. During multiline paste, strip only leading numbered-list markers such as `1.`, `2)`, `(3)`, hierarchical numbers, and equivalent Thai digits; never strip unpunctuated numbers that may be part of the specification itself.

Item links use auto-growing multiline text areas following the same height rhythm as item names. Clicking a populated link field copies its trimmed URL to the clipboard, while double-clicking opens its HTTP(S) URL in a new browser tab with opener isolation. Domain-only values are treated as HTTPS; empty, malformed, and non-HTTP(S) values do not open a tab. These interactions remain available in read-only purchase views.

Purchase totals may include an optional tax percentage and an optional operating-cost allowance percentage. Both additions are calculated independently from the original item subtotal, never compounded: final total = subtotal + subtotal×tax rate when enabled + subtotal×allowance rate. Persist the enabled flag and both rates with each purchase.

Enter in ordinary step-2 form controls must never submit or close the purchase dialog. Enter in a specification field moves focus to the next specification field. Each row's displayed unit price and row total include the active tax and allowance adjustments, while the stored item price remains the original base price so toggling or changing adjustments never compounds them.

Every purchase item has its own persisted workflow status in the items JSON: `รอ`, `อนุมัติ`, `ทำเรื่อง`, or `ตรวจรับ`. New items and legacy items without a status default to `รอ`. Until role-specific transition rules are implemented, editable purchases expose the status as a per-row dropdown and read-only purchases display it disabled.

Every purchase item also has a persisted material type in the items JSON: `วัสดุโรงงาน`, `วัสดุอิเล็ก`, or `วัสดุคอม`. New and legacy items without a recognized type default to `วัสดุโรงงาน`; editable purchases expose a per-row dropdown and read-only purchases display it disabled.

The desktop item table should fit within the 90vw step-2 modal without a horizontal scrollbar at the standard 1760px-wide reference viewport. Keep quantity and unit columns compact and allow the item-name column to be narrower before reducing the link field.

Use the bundled Sarabun webfont across the entire application at weights 400, 500, 600, and 700. It is the durable Thai typography choice because its looped Thai letterforms are easier to read in this document-heavy system; keep Tahoma and generic sans-serif only as fallbacks.

The step-2 action bar exposes two local `.xlsx` exports: one named for Excel and one named for Google Sheets import. Both workbooks include embedded item images in a dedicated image column plus item specs, base and adjusted prices, tax, allowance, quantity, unit, material type, status, and link; exports must not submit or close the dialog.

The purchase dialog is a three-step flow: basic information, editable item details, then a read-only review. The review groups only material types present in the purchase into tabs (`วัสดุโรงงาน`, `วัสดุอิเล็ก`, `วัสดุคอม`), presents each group as readable text rather than form controls, and is the only step exposing the final Save action.

The read-only review table uses medium-contrast blue-gray borders around the container, header, item rows, image cells, and total bar; boundaries must remain clearly visible on a white background without becoming dark or heavy.

The read-only review table header uses a distinct blue-gray filled background and a stronger bottom rule. Thin vertical grid lines divide every header and body column, complementing the existing horizontal row rules.

Summary-table image previews sit inside a full grid-cell wrapper with 5px inner spacing on all four sides around the framed 96px preview, so image borders never touch row or column dividers.

The review summary bar shows two adjusted totals: the overall purchase total across every material-type tab on the left, and the currently active material type's subtotal on the right. Both include active tax and allowance adjustments.

The review total bar uses the same blue-gray fill as the table header. Grid dividers must span the full cell height, including between sequence/name and status/image; badges sit inside full-width cell wrappers and must never serve as the grid cells themselves.

User roles are `admin`, `supervisor` (หัวหน้างาน), `engineer` (วิศวกร/ช่างเทคนิค as one combined role), and `administrative_officer` (เจ้าหน้าที่อำนวยการ). Legacy `user` and `technician` accounts migrate to `engineer`. The combined engineer/technician role preserves the former staff permissions: create purchases and edit only their own; other rows show a disabled gray Edit button. Administrative officers temporarily share those base permissions until their workflow is defined. Supervisors review pending purchases, may edit all three steps, and approve them. Authorization is enforced by the API, not only the UI.

Administrative officers may click `ตรวจสอบความถูกต้อง` in the `รายการพร้อมทำเรื่อง` view and edit any purchase whose status is `พร้อมนำไปซื้อ` or `อยู่ระหว่างพัสดุดำเนินการ` through all three floating-dialog steps. This exception is restricted to that workflow and enforced by the API; it does not grant general editing access to purchases in other stages.

Ordinary create/edit flows always end at step 3 with `บันทึกรายการจัดซื้อ`. Supervisor and Admin flows opened through `ตรวจสอบความถูกต้อง` have four steps for purchases in either `รอหัวหน้างานตรวจสอบ` or `พร้อมนำไปซื้อ`. Step 3 is read-only summary with a `ต่อไป` button. Step 4 lets the reviewer optionally select other pending purchase documents, preview the combined approval grouped first by material type tabs and then by original requester/document, and approve the whole batch. Every source purchase keeps its owner and document number and shares an `approval_batch_id`; approving without selections approves only the current document. Both Supervisor and Admin may perform this approval, enforced by the API.

For purchases past `รอหัวหน้างานตรวจสอบ`, the step-1 status field is an editable dropdown for `admin`, `supervisor`, and `administrative_officer`. It offers `รอหัวหน้างานตรวจสอบ`, `พร้อมนำไปซื้อ`, `อยู่ระหว่างพัสดุดำเนินการ`, `พิจารณาผล`, `รอตรวจรับ`, and `ตรวจรับแล้ว`. Pending purchases keep a read-only status and must be approved normally before entering this workflow. Status authorization and allowed values are enforced by the API.

Existing purchases whose status is `รอหัวหน้างานตรวจสอบ` or `พร้อมนำไปซื้อ` expose a left-aligned `บันทึกและปิด` action in every available purchase-dialog step (1 through 4). It validates and persists the current edits, then closes through the normal save callback. In review mode it must save with `approve: false`; it never approves or combines documents.

In approval step 4, selecting at least one other purchase changes the primary action from Approve to `ต่อไป` and expands the review flow to five steps. Step 5 is the mandatory merged-batch review: tabs are generated from every material type present, rows remain grouped in source-document order, and each source document receives a distinct, consistent text/accent color. Approval occurs only from step 5. With no additional selection, the flow remains four steps and approval remains on step 4.

For Administrative Officers opening an already combined batch, the merged review is step 5 of 6 and provides Back and Next actions. Step 6 drafts one printable document per material type using tabs. Each draft has an editable blank document heading, the source purchases' principles/reasons, and a read-only item table. Printing targets only the active material-type document and supports the browser's Save as PDF flow.

For an Administrative Officer opening a single, unmerged purchase in `พร้อมนำไปซื้อ`, use a four-step procurement flow rather than the normal three-step edit flow. Step 4 is the printable document-draft screen with material-type tabs, editable persisted headings, PDF printing, Back, Save and Close, and `ส่งเรื่องเข้าพัสดุ`. Sending a single purchase is supported without requiring an `approval_batch_id` and transitions that purchase to `อยู่ระหว่างพัสดุดำเนินการ`.

For an Administrative Officer reopening a single, unmerged purchase already in `อยู่ระหว่างพัสดุดำเนินการ`, retain the same four-step flow. Step 4 remains the printable document-draft screen and its workflow action is `พิจารณาผล`; this saves the draft, transitions the purchase to `พิจารณาผล`, and closes the dialog. Reopening it from the consideration queue keeps the document screen and exposes `รอตรวจรับ` as the next transition.

At step 6 of an Administrative Officer's combined-batch flow, the action area has Back and `ส่งเรื่องเข้าพัสดุ`. Sending transitions every document in the same batch from `พร้อมนำไปซื้อ` to `อยู่ระหว่างพัสดุดำเนินการ`, closes the dialog, and moves the batch to the procurement-processing queue.

The right side of the step-4/5 combine footer displays `ราคารวมชุดอนุมัติ`. It updates immediately as documents are selected or deselected and sums each source document's adjusted total, including its own tax and operating-cost allowance. The edited primary document is calculated from its current in-dialog values rather than its last persisted amount.

Purchase-list rows sharing an `approval_batch_id` must be reordered into one adjacent group and enclosed by a single teal rectangular overlay. Its centered message states how many purchase documents are combined. Supervisor/Admin can click the overlay to open the review dialog directly at step 4 with existing batch peers preselected; removing selections and approving updates or dissolves the batch while preserving every source document.

The merged-batch overlay also displays the combined adjusted amount of every purchase document in that batch, formatted as Thai baht beneath the group message.

The main purchase list has a dedicated `ยอดเงิน` column between requester and creation date. It shows the saved adjusted amount of each purchase document; an overlay may intentionally obscure values for documents that are combined in a batch.

The main purchase-list action column contains only the applicable action button; do not show an unused overflow (three-dot) control. Its shared table-column width adapts to the widest action currently visible (compact for Edit, wider for Verify), preserving aligned grid columns across every row.

The purchase-list creation-date column shows the Thai creation date on its first line and the Asia/Bangkok hour and minute followed by `น.` on its second line; both are centered in the column.

The fiscal-year filter uses an application-owned rounded dropdown rather than a native select, so its option list has rounded corners and teal hover/selected states consistent with the rest of the system.

Sidebar menu labels are compact, single-line labels: `หัวหน้างานตรวจสอบ`, `พร้อมจัดซื้อ`, and `รอพัสดุดำเนินการ`. Sidebar menu text uses normal (400) weight. The fiscal-year filter trigger shows the selected year as a number only (for example `2569`), while the option list keeps the full `ปีงบประมาณ 2569` labels.

The purchase-list star is vertically centered in its row. A purchase created by the signed-in user always has a gold star. Other purchases have a neutral gray star until they have been opened eight or more times, at which point they have a glowing purple star; the server persists and increments this aggregate view count whenever a purchase (or every member of a merged batch) is opened.

Clicking the blurred backdrop around any floating dialog must never close that dialog; users close it explicitly with the close, cancel, or saved-success actions. Approval succeeds for a selected source document in `รอหัวหน้างานตรวจสอบ`, `พร้อมนำไปซื้อ`, or `อยู่ระหว่างพัสดุดำเนินการ`; only later receiving/complete stages cannot be merged. A successful approval closes the dialog through the normal save callback.

The sidebar Settings button opens a floating account-permissions dialog. Admin remains the primary role but may toggle an additional persisted `canSupervise` capability for their own account; only Admin with that capability and supervisor-role accounts may review/approve. Supervisor and staff accounts cannot self-escalate or change their primary role in Settings.

The user-facing label for the document queue whose persisted status is `พร้อมนำไปซื้อ` is `รายการพร้อมทำเรื่องจัดซื้อ` in both the sidebar navigation and the selected page heading/empty state. Display that persisted status to users as `พร้อมทำเรื่องจัดซื้อ`; keep the stored value unchanged for backward compatibility.

The Add/Edit User dialog uses an application-owned rounded department dropdown with the same teal hover and selected-item treatment as list filters. Its department choices are `งานวิศวกรรม Mechatronics`, `งานขึ้นรูปชิ้นงานความละเอียดสูง`, `งานหอดูดาวแห่งชาติ`, and `ศูนย์ปฏิบัติการหอดูดาวและวิศวกรรม`.

The persisted status `อยู่ระหว่างพัสดุดำเนินการ` represents a purchase handed to procurement for processing and is displayed to users as `ส่งเรื่องเข้าพัสดุ`. It has its own sidebar queue between `รายการพร้อมทำเรื่องจัดซื้อ` and `การตรวจรับ`, and that queue filters to this status only. It is also available in the global status filter.

For an Administrative Officer opening a combined batch already in `อยู่ระหว่างพัสดุดำเนินการ`, open directly at step 6. The document headings remain editable and persisted. Its workflow action is `พิจารณาผล`, which moves every document in the batch together. Opening that batch from the consideration queue returns to step 6 and exposes `รอตรวจรับ`, which moves the entire batch into receiving.

Opening a combined batch in `รอตรวจรับ` launches the dedicated receiving-inspection dialog. It separates items into material-type tabs and shows read-only item names/specifications, quantity/unit, source requester/document, and image. Every specification result cycles `pending` (gray dash) → `pass` (green check) → `fail` (red cross) → pending. The item-level result toggles between pending and pass and forces all specifications to the same value; any manually failed specification automatically makes the item result fail. Receipt results are persisted per source purchase in PostgreSQL and can be resumed later.

The receiving-queue action is labeled `ตรวจรับ / แก้ไข`. Its receiving-inspection footer contains `ปิด`, then `ย้อนกลับไปแก้ไข`, then `บันทึกผลตรวจรับและปิด`. The edit-back action opens the existing printable-document stage (step 6 for a combined batch and step 4 for a single purchase); its normal Back controls may then be used to reach earlier editable purchase stages.

When returning from receipt inspection to correct a purchase, every intermediate editable stage uses a `ต่อไป` action only; it must never prematurely save or report an authorization error. A combined batch follows six stages and its final document stage saves then returns to receipt inspection. A single unmerged purchase follows five stages: its document stage is step 4, step 5 is receipt inspection, and its Back action returns to the document stage. Administrative Officers may persist corrections while a purchase is in `รอตรวจรับ`.

Every editable floating-window step for an existing purchase exposes a left-aligned `บันทึก` action. It persists the current form or receipt-check state without closing the dialog or changing the current step. New-purchase creation is the only exception: it is saved only through the final creation step.

Purchases in `พิจารณาผล` open first at the supplier-entry stage: step 5 for a single purchase and step 7 for a combined batch. This stage persists up to five shop/company names. The following stage contains the consideration inspection table without the original requester column, and then continues to a read-only failure summary. Consideration checks are stored separately from receipt checks and include pass/pending/fail per item and specification plus a per-item consideration note, without moving the purchase to `รอตรวจรับ` yet.

Consideration inspection is supplier-centric. After supplier entry, users review one supplier at a time, select which material types that supplier offered, evaluate only those items, and proceed to the next supplier. Advancing from the final supplier opens a company-grouped summary showing pass-all, pending, and failed items/specifications for each supplier.

In consideration inspection, pending item/specification controls use a question-mark icon (not a dash). Supplier material-type choices use a clean inline label followed by styled checkbox options, without a fieldset/group-box border.

Keep an 8px visual gap between the supplier material-type label and the first checkbox option, matching the spacing between the checkbox options themselves.

In the supplier-based consideration table, item names render as plain text rather than read-only textareas. The consideration-note column contains only its textarea; guidance is provided through the textarea placeholder instead of a separate label.

Images in the supplier-based consideration table align to the top of their row, stay horizontally centered in their image column, and retain 14px vertical plus 16px horizontal whitespace.

The supplier-based consideration image column is 164px wide so its 118px image tile and horizontal whitespace fit without overflowing or biasing toward either edge.

Saving consideration results with any failed item or specification changes the single purchase or whole merged batch to `พิจารณาผลไม่ผ่าน`; this status uses a red badge and remains in the consideration queue for correction. A later save with no failures returns it to `พิจารณาผล`; pending checks alone retain that normal consideration status.

`พิจารณาผลไม่ผ่าน` is surfaced in the dedicated `เอกสารตีกลับ` menu below `การตรวจรับ`, not in the active `พิจารณาผล` queue. The return queue is intentionally extensible for future kinds of returned documents.

Use the same custom rounded dropdown menu treatment for document-status filtering and fiscal-year filtering. Do not use a browser-native select for the status filter, because native option styling conflicts with the system visual language.

The sidebar brand sublabel is `ศูนย์ปฏิบัติการหอดูดาวและวิศวกรรม`; it may wrap to two compact lines below the product name while preserving the fixed brand-bar height.

All list queues share one fiscal-year filter that initializes to the current Thai government fiscal year (currently 2569), shown as `ปีงบประมาณ 2569`. `ทุกปีงบประมาณ` remains an explicit option only after the user opens the selector.

The append-only `ประวัติการดำเนินการ` audit log is visible to every authenticated role from the sidebar footer above Help. Record successful data-changing actions and document views with an actor snapshot, timestamp, related document, action label, and compact non-sensitive details; never log passwords or image payloads. Audit records are searchable but cannot be edited or deleted through the application.

In the audit table, the detail toggle button must retain visible whitespace on every side inside its column rather than stretching to the row edges. Expanded metadata is inset from the table edge with generous horizontal padding so labels and values read as a subordinate detail block.

All procurement list views use the same 210px action column and full-width centered action buttons, sized for the longest action label, so changing views or statuses does not shift the table columns.

In the `รายการพร้อมทำเรื่อง` view, the row action is labeled `ตรวจสอบความถูกต้อง` with a check icon instead of `แก้ไข`; until its dedicated downstream workflow is defined, it opens the same editable purchase dialog and preserves existing edit authorization.

For an Administrative Officer in the all-purchases view, use the same `ตรวจสอบความถูกต้อง` action label and check styling rather than `แก้ไข`, even when a row remains disabled by its existing authorization rule. The label communicates the workflow intent; API and existing UI authorization still control whether it can open.

The purchase-list action column reserves enough width for the full `ตรวจสอบความถูกต้อง` button plus the overflow menu without clipping; reclaim space primarily from the flexible purchase-title and requester columns.

The main purchase-list table uses clearly visible blue-gray grid lines: a medium-contrast outer border, full-height vertical column dividers, and horizontal row dividers. Keep them subtle enough for a document UI but distinctly darker than the page background.

For a merged-purchase overlay, show the source-document creator name(s) between the combined-document message and the combined total. The creator is the requester/account that created each source document; do not add a separate creator column to procurement list tables.

When an Admin or Supervisor reviews a purchase in `รอหัวหน้างานตรวจสอบ`, step 2 is `แต่งตั้งคณะกรรมการ`; committee controls do not appear on step 1. Step 2 uses two side-by-side columns: `คณะกรรมการพิจารณาผล` and `คณะกรรมการตรวจรับ`. Each custom dropdown lists active users with their department. The first selected member in each group is labeled `ประธานกรรมการ`; subsequent members are numbered `กรรมการ`, and selecting the trailing blank row automatically creates the next selector. Both groups persist as user identity plus name/department snapshots in PostgreSQL. In this review flow, the previous item, summary, combine, and merged-preview stages shift forward by one step.

Rows belonging to a merged purchase batch remain visually muted beneath their overlay, but the batch must connect directly to adjacent ordinary rows: do not use external vertical margins that break the table grid lines.

Use the exact action label `ตรวจสอบความถูกต้อง` and the same verification-button styling for reviewable purchases in both the all-purchases view and the `รายการพร้อมทำเรื่อง` view; do not shorten it to `ตรวจสอบ`.

Build app UI in `src/`. Keep `.openai/hosting.json`, `worker/index.js`, `scripts/prepare-sites-build.mjs`, and `tests/sites-worker.test.mjs` intact so the same local prototype can be handed to Sites. Before a Sites handoff, run `npm run build` and `npm run test:sites`; the build must leave `dist/client/index.html`, `dist/server/index.js`, and `dist/.openai/hosting.json`.
