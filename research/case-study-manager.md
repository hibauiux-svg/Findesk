# B2B - Finance

## Project topic

Every business needs accounting. Behind every balance sheet and tax filing is a team of people entering transactions, checking bills, matching bank statements and chasing documents. Before any of it is filed, someone has to check that the team's work is right.

My project is a **B2B product for the finance manager of a company**. The manager's main job is to review the work their accounting team does: data entry, bookkeeping, bank reconciliation, and GST and TDS preparation and filing. The product helps the manager check that work, find mismatches early and move it to CA approval and filing without checking every line by hand.

## Why I Chose This Area

Before I became a design student, I worked as an accountant. My job was numbers: enter the transactions, match the records, close the books. But the numbers were never the hard part.

Two records that should have matched did not, and I found out at the last minute, with the deadline already close. Sometimes I did the same check twice, because nobody on the team knew what was already done.

In a company's finance team, every piece of that work then goes to the manager to be checked before it can be filed or closed. That review is where all of these problems finally land.

None of this was about the numbers. It was about review and coordination: what has been checked, what is wrong, who must fix it and what happens next. Software already helped with the books. Very little helped the person checking them.

To test it, I stopped assuming and started asking. I interviewed professionals in different accounting roles.

## User Roles

Accounting work is a team sport. One person almost never finishes it alone. In my interviews, I found these roles, each handing work to the next:

- **Accountant** – the person who handles day-to-day financial and accounting work.
- **Team leader** – the person who manages and reviews the work done by accountants.
- **Manager** – the person responsible for the overall accounting operations and team performance.
- **Auditor** – a professional who examines financial records to verify their accuracy and compliance.
- **CA (Chartered Accountant)** – a qualified finance professional who provides expert financial, accounting, tax and compliance oversight, and approves work before filing.

In this project, all of these roles work on the books of one company. The story always starts with a bill, an invoice or a bank entry, and ends with a filing or a closing. In between, every piece of work passes through the manager's review. That is where most problems finally show up.

**The manager's job in one line:** the team enters data and prepares GST and TDS work; the manager reviews it, sends back what is wrong, and passes what is right to the CA for approval and filing.

## How I Did the Research

| # | Who I spoke with | Main work | Tools they use |
|---|---|---|---|
| 1 | Accounts assistant at a CA firm | Bank reconciliation, purchase and sales entry, MIS, GST/TDS/ITR work | Excel, Tally |
| 2 | Audit assistant | Collecting client data, verification, GST/TDS filing, fixing mismatches | Tally, Excel, Winman |
| 3 | Accounts and bookkeeping staff at a company group | Daily transactions, bill entry, day closing, month-end closing, bank reconciliation | Retail and ERP software |
| 4 | Team leader at a chartered accountancy firm | Team checking, work allocation, client meetings, GST/TDS oversight | Excel, Tally, Datamate |

Some of the people I spoke with work at CA firms, where the same review step happens for many companies. I designed for the version of this job inside one company: one finance manager reviewing their own team's work on that company's books. The review problem is the same in both places.

You can see my full research board here:

<https://www.figma.com/board/Ott3tIXxsvG5bpmRzIiHFa/Finance?node-id=0-1&t=W5hhApsIZwYgJDAe-1>

## What the Workflow Looks Like

Even though the roles were different, the work followed the same path every time:

1. **Collect** – bills, invoices, bank statements and receipts come in from vendors, customers and banks.
2. **Enter** – transactions go into Tally, Zoho or an ERP.
3. **Verify** – the accountant checks records and tax details.
4. **Reconcile** – bank balances are compared with the books.
5. **Calculate** – profit and loss, cash and tax are prepared.
6. **Review** – the team lead or manager checks the team's work and sends back corrections.
7. **Approve and File / Close** – the CA approves, and GST, TDS, ITR, day closing or month-end closing is completed.

The weak spot for the manager is **Review**. Every late document, wrong entry and missed check from the earlier steps lands here, close to the deadline, and the manager has to find it by hand.

## Key Findings

### 1: Reviewing the team's work is the manager's main job, and it is done by hand

The team leader described the day as meetings, supporting the team and, above all, checking and verifying what each team member has done. They check GST, TDS and bookkeeping work against an Excel checklist and update it item by item. Getting the team's data ready for audit, correcting mistakes and finalising, was the most time-consuming and frustrating part of the job.

**How they cope today:** A checklist in Excel lists the team and their work. The manager opens each piece of work, checks it, and updates the sheet by hand.

**Where this falls short:** Every item is checked one by one, so review time grows with the size of the team and the number of entries. The checklist only records that something was checked, not what was wrong or what was sent back.

### 2: Mismatches are found late, at review

GST records and accounting records can differ. Incoming data can have missing or wrong entries, and a missed cheque entry means the work has to be verified again. In my interviews, finding these mismatches was described as very hard, because it is all done manually.

**How they cope today:** They compare GST and accounting records by hand, verify details on GST and IT portals, find the wrong or missing entries and correct them. The manager checks the team's work again before it moves to the CA.

**Where this falls short:** The mismatch is usually found late, during review, and then explained and fixed under time pressure. Because the checking is manual, work is likely to be delayed.

### 3: The manager cannot see whose work is where

Because many people touch the same work, it is hard to know what is done, what is checked, what was sent back and what is waiting for the CA. The team leader said they cannot see together which work sits with which person. They keep separate Excel sheets for it.

**How they cope today:** Separate Excel checklists and status sheets. A lot of the status stays in people's heads, so the manager asks around.

**Where this falls short:** A manager cannot tell at a glance which check is ready for CA approval, which is stuck and who must act. Problems stay hidden until the deadline is close.

### 4: Late documents push everything toward the review deadline

Late data came up in three of four interviews: details from parties arriving late, parties not responding, and bank statements arriving only when the head sends them. When the inputs arrive late, the work arrives at the manager late too.

**How they cope today:** Accountants call vendors and customers again and again, and managers step in and follow up directly.

**Where this falls short:** Late inputs squeeze the time left for review. The manager ends up checking more work in fewer days.

### 5: The tools do not talk to each other well

People use Excel, Tally, Zoho, ERP software and other outside software together. The team leader described importing data into some software as very difficult, and said work in difficult outside software takes extra time.

**How they cope today:** Excel acts as the bridge between tools. Checklists, templates and calculations live there, and data is moved from one system into another by hand.

**Where this falls short:** The same data is handled more than once. Importing can fail or need fixing, and people lose time switching between tools.

### 6: Some software feels too complicated

The team leader wanted the process to be more user-friendly. Large amounts of data also made sorting and reviewing slow and tiring.

**How they cope today:** They keep using the software and push through the large data, sorting it by hand.

**Where this falls short:** A complicated tool means a heavier training burden, slower review and more frustration.

### The pattern behind it all

**Work arrives late → checked by hand → mismatches found at review → sent back → rework → deadline pressure.**

The manager sits at the point where this chain breaks. If we make review faster and more reliable, we help the whole team, not just one task.

## The Problem I Chose to Solve

By now the research had shown me many problems: late documents, mismatched records, slow reconciliation, scattered tools, hard-to-use software and no clear status. If I tried to fix all of them, I would build a product that does everything and solves nothing well.

So I asked one question: **for the manager, which problem comes first, and which problems are just its results?**

### Three problems that look similar, but are not

|  | Reviewing the team's work by hand | Missing or late documents from parties | Tracking work and status |
|---|---|---|---|
| **What it is** | Checking each team member's work line by line and finding mismatches | Bills, statements or receipts do not arrive, or arrive incomplete | Not knowing whose work is done, checked, sent back or waiting |
| **Where it happens** | Review, the last step before CA approval | Start of the workflow (Collect) | Across the whole workflow |
| **Whose pain it is** | The manager's directly | Mostly the accountant's and audit assistant's | The manager's, as a result of review living in Excel |
| **Evidence in my interviews** | Named by the team leader as the most time-consuming and frustrating part; related manual checking in two other interviews | Raised in three of four interviews | Clear in the team leader interview (separate Excel sheets) |
| **Cause or result?** | The manager's **bottleneck**. Every earlier problem surfaces here | A **cause** upstream, but it depends on vendors, customers and banks, outside the team's control | Mostly a **symptom** of review being done in Excel |
| **Business impact** | Delayed finalising, rework, mistakes slipping through under pressure | Filing delays, late fees, interest | Extra follow-up and confusion |

**Reviewing the team's work.** This is the manager's core job and the step they named as the hardest. It happens inside the company's finance team, so the product can change it end to end. If review becomes faster and catches mismatches earlier, much of the later rework and deadline pressure gets smaller.

**Tracking comes with it, only as far as it helps review.** I will not build a general task manager. I will build just enough tracking to show whose work is where, what was sent back and what is ready for the CA.

**Documents from parties come later.** They are an important cause, but they mainly affect the accountant and depend on vendors, customers and banks responding. For the manager, the first win is making review itself reliable.

## The problem statement

**Finance managers in companies spend most of their time checking their accounting team's data entry, bookkeeping, GST and TDS work before it goes to the CA and to audit. They check each item by hand against an Excel checklist, so mismatches are hard to find and are often caught late, close to the deadline. Because the checklist and status live in separate sheets, they also cannot see whose work is ready, what was sent back and what is waiting for CA approval. The result is slow review, rework under deadline pressure, and the risk of mistakes reaching filing, along with late fees and interest.**

### What this problem causes

- **For the manager or team lead:** most of the day goes into line-by-line checking, with no quick way to see where problems are or whether the month is ready.
- **For the accountant:** mistakes come back late, close to the deadline, and must be fixed under pressure.
- **For the CA:** work reaches approval late, with little time left to look at it properly.
- **For the company:** delayed filing, with possible late fees and interest, and the risk of errors reaching the filing.
- **For the work that follows:** filing and month-end closing wait for review, so every later step starts late.

## How Each Finding Shaped the Design

| Finding | Design decision |
|---|---|
| 1. Review is done by hand | A review workspace that replaces the Excel checklist, with clear stages up to CA approval |
| 2. Mismatches are found late | Automatic checks that flag mismatches as exceptions, so the manager starts with what is wrong |
| 3. The manager cannot see whose work is where | A team board showing each person's work, its stage and what is stuck |
| 4. Late documents squeeze review time | "Waiting on party" shown on the board, so the manager can step in early |
| 5. Tools do not talk to each other | A layer on top of Excel, Tally and Zoho, with easy import and export |
| 6. Software feels complicated | Plain language, short flows, one next step per screen |

### Finding 1: Review is done by hand

**What I learned:** The manager checks every piece of work against an Excel checklist, and this takes the most time.

**How the product helps with review:**

- Each month has a review checklist: data entry, bank reconciliation, GST and TDS items, each with an owner and a due date.
- Work moves through clear stages: **Prepared** by the team member → **Reviewed** by the manager → **Approved** by the CA.
- For each item, the manager can mark it verified, or send it back with a comment that says what to fix.
- Every review action is logged, so anyone can see what was checked, by whom and when.

**What this replaces:** the Excel checklist and the manual updates to it.

### Finding 2: Mismatches are found late

**What I learned:** Mismatches are found by hand, late, and fixed under time pressure.

**How the product helps:**

- The product runs checks on the team's work and flags mismatches before the manager opens it. For example: books vs GSTR-2B, TDS deducted vs TDS deposited, and bank vs ledger.
- Each mismatch is shown as an exception with a reason, an owner and a status, instead of being hidden inside the data.
- The manager reviews the exceptions first, instead of reading every line.
- I will start with one or two checks and add more once I learn which matter most.

### Finding 3: The manager cannot see whose work is where

**What I learned:** Status lives in separate spreadsheets and in people's heads.

**How the product helps with tracking work:**

- One team board shows every check and task with its owner, stage and due date.
- Items that are stuck, sent back or overdue stand out.
- A readiness view shows how close the month is to CA approval and filing.
- Each role sees what it needs. The team member sees their tasks and what was sent back. The manager sees the whole team. The CA sees what is ready to approve.

**What this replaces:** the separate status sheets and the habit of asking "where are we on this?"

### Finding 4: Late documents squeeze review time

**What I learned:** When inputs arrive late, work reaches review late.

**How the product helps:**

- Now, indirectly: items waiting on a vendor, customer or bank are marked "Waiting on party" on the board, so the manager sees them early and can follow up before the deadline.
- Later, directly: document requests to vendors and customers, with reminders, can be added, so the data arrives on time.

### Finding 5: Tools do not talk to each other

**What I learned:** Excel is the bridge between tools, and moving data by hand causes duplicate work.

**How the product helps:**

- It works on top of the tools people already use and does not ask them to leave Tally, Zoho or Excel.
- Existing Excel checklists can be imported, and review reports can be exported to Excel.
- Guided import with clear error messages. My onboarding already lets users import their team from Google Workspace or a CSV file.
- Deeper integrations with accounting software come later, once I learn which systems matter most.

### Finding 6: Some software feels too complicated

**What I learned:** Complicated tools create a training burden and frustration.

**How the product helps:**

- Short flows with one clear next step on each screen.
- Smart defaults so users type less. My onboarding already pre-fills the currency, the financial year and GST settings.
- A "Skip for now" choice, so no one is stuck on a setup step.
- Error messages in plain words that say what went wrong and how to fix it.

## Who This Is For (Target Audience)

**Primary users – the people the product is built around**

- Finance managers in companies who review their accounting team's work and finalise it for CA approval, filing and audit.

**Daily users – the people whose work is reviewed**

- Accountants and bookkeepers who prepare the work and fix what is sent back.
- Audit assistants who verify data and fix mismatches.

**Secondary users – people who use it less often but still matter**

- CAs and auditors who approve the reviewed work.
- Business owners and directors who need to know the numbers are ready.

## Research to design
