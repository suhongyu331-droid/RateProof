# RateProof

**Version 0.3** · ETH, RPL, USDC and USDT. Choose a single asset and enter an independent monthly USD price. Stablecoin mode allows up to six decimal places and never assumes a dollar peg. Changing the asset clears prices. Replace the sample rows before checking your own batch.

**Feedback privacy** · Use the synthetic ETH test or choose **Counts only** to export a JSON summary with row counts and issue counts. Review it before sharing. Never post payroll, payout addresses, identifiers or regular CSV/JSON exports.

Check a USD-denominated payout list against one separately approved monthly price **before** a payment is signed. The offline tool flags a stale month, a wrong amount, repeated IDs, and offsetting errors without asking for a wallet. It runs locally in a recent browser, in English or Simplified Chinese. A command-line version uses the same engine.

**[Download the single-file demo](./RateProof.html)** · Open the file locally. On GitHub, choose **Download raw file** on its file page. No account, extension or package install is needed to run it.

| Test case | What a reviewer should see |
| --- | --- |
| Public RPL stipend correction | One wrong pricing month and a shortfall of 33.61 RPL |
| Corrected example | Same USD, zero difference, no settlement claim |
| Synthetic ETH list | Total agrees, one row over and one row under by 1 wei |

## Reproduce two cases in under a minute

1. Open **RateProof.html** in a browser. The app follows your browser language. Use the language switch or append #en or #zh to the file URL. The starting view reconstructs one line from Rocket Pool's November 2026 GMC report.
2. The public note describes a USD 197.35 stipend calculated at September's USD 1.77 per RPL. That gives 111.50 RPL. At November's USD 1.36 per RPL, the rounded amount is 145.11. The tool flags a 33.61 RPL difference and a month conflict. **Try correction** shows a counterfactual recalculation. The demo makes no claim about settlement.
3. Click **ETH test** for synthetic data. A shortfall of one wei and an excess of one wei leave the total unchanged. Both lines are flagged. Open **Optional ETH check** and compare the local list of wei values. Two expected amounts are missing and two unexpected amounts appear.
4. Click **Check my batch** to paste de-identified rows. Replace the demo rates and month with independently reviewed inputs. Click **Run checks**. Export results to CSV or exact-decimal JSON. The exports cover the sheet check only. The optional wei check stays on screen. Treat exports as sensitive. In a spreadsheet, import numeric columns as text to preserve long decimals.

**中文**　打开 HTML 文件即可复算。选择“核对我的批次”，分别填入独立确认的月份和美元单价，再粘贴脱敏记录。同一批只用一种币及一种定价规则。历史锁价、补发或分期款另开一批。不需要钱包、私钥或网络。

## Inputs and limitations

- Rates use two columns, `month,rate`. Use one YYYY-MM and one positive USD price per token with up to 12 decimal places. Supply the batch month separately from dates on the payout sheet. Use only the batch price to compute expected units. Other month matches are clues and can be ambiguous.
- Payout rows use `id,date,usd,draft`. The date is the **pricing month or pricing date** on the row. YYYY-MM and YYYY-MM-DD are accepted. Use positive USD with at most two nonzero fractional places and a nonnegative draft quantity in the chosen asset. IDs are case-insensitive, 1–48 ASCII letters, digits, hyphens, underscores or dots with an alphanumeric first character. Use line references, never personal data. A local file import replaces only the payout rows. Review the asset, precision, batch and price table separately.
- Paste tab-separated cells or plain comma-separated fields. Single-line quoted fields are supported. Exact headers allow reordered columns and additional fields. Avoid currency symbols or thousands separators. Additional columns are ignored. Maximum 500 rows and 200,000 characters per input. Malformed files stop the run. Every copy of a duplicate ID and any row with invalid required fields is excluded. Other review rows **are included** in partial totals. Resolve exceptions before relying on any total.
- Use a single policy per batch. Round half up on each line to 0–18 places. A positive gap means the draft is short. Both short and excess totals are retained. Arithmetic uses scaled integers. A zero expected payment after rounding triggers review. The dashboard bars are illustrative, the line table preserves exact values.
- Optional ETH amount-count check accepts a sanitized local JSON object with chainId 1 and a transactions array containing value strings in wei. It compares frequencies of expected amounts irrespective of order. Only plain value lists without encoded calls are supported. Never paste a full private transaction file. This check ignores payees. Swapping two recipients can pass. It does not parse a full Safe workflow or establish on-chain inclusion.
- There is no network API, private-key entry, transaction construction, signature request or transfer. Reference links open only when followed. The operator supplies and verifies prices and budget approvals. The output cannot validate permissions, ownership, addresses, block data, contract behavior, fee handling or the correctness of an organization's policy. The tool is independent and experimental. It has no endorsement from any DAO.

## Rebuild and test

The browser copy has no runtime dependencies. For the optional CLI and tests, use Node.js 20+ from this folder. The independent check uses Python 3.10+ and Node.js. No package installation is needed.

```text
node build.cjs
node --test test.cjs
python verify.py
node check-batch.cjs 2026-11 RPL 2 months.txt report.txt
node check-batch.cjs 2026-11 ETH 18 eth-rates.txt eth-drafts.txt eth-values.json
```

The CLI prints the audit to stdout and a summary to stderr. Exit codes are 0 for an arithmetic match, 1 for exceptions and 2 for unsupported batch input. Both supplied cases deliberately exit 1. The suite includes 31 tests, plus 5,700 deterministic comparisons against Python Decimal. A passing test suite cannot substitute for payment review.

## Reusing a sheet

Copy the approved USD amounts, planned token quantities, pricing dates, and unique line references. Use the header names in report.txt. Import a UTF-8 file under 200 KB or paste the cells. The checker looks for the four header names in any order and ignores extra columns. Export only the minimum data needed. The reference rates in months.txt come from the public reports below.

## Public evidence

- [GMC November 2026 report and correction, 2–3 December](https://dao.rocketpool.net/t/gmc-2026-11-01-2026-11-30-treasury-report/4192). The ID is an invented row reference and the row date represents the reported pricing month. This is a reconstruction from the disclosure, not a new discovery or a transaction trace.
- [GMC September 2026 report](https://dao.rocketpool.net/t/gmc-2026-09-01-2026-09-30-treasury-report/4111) and [October 2026 report](https://dao.rocketpool.net/t/gmc-2026-10-01-2026-10-31-treasury-report/4166) supply the comparison prices. The ETH demo rate is fictional.
- [Round 41 review](https://dao.rocketpool.net/t/round-41-september-7-october-7-grants-bounties-retrospective-awards-results/4114). This prototype addresses upstream date/rate consistency. It does not require a separate allocation manifest or retrieve blockchain receipts.
- [ETH and wei](https://ethereum.org/developers/docs/intro-to-ether/). One ETH is 10^18 wei.

MIT license. AI-assisted prototype. No field adoption, institutional affiliation or client approval is claimed.
