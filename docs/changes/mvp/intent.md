# Intent: the Accountable MVP

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Proposed outcome

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. This first version, the MVP, is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

### Five sections

- **Dashboard**, the landing page: how sales are going at a glance. Deals won and revenue won month by month over the last 12 months (up to and including the current month), the open pipeline and its expected revenue (each deal's value times its probability of close), a sales funnel showing how much value reaches each stage, recent activity, and the follow-ups that are coming up or overdue. It should be visually stunning, with at least a line chart, a bar chart and a visual of the pipeline. Which figures each one shows, and how, is the designer's call.
- **Organizations**: the companies we do business with. Open one to see its contacts and deals.
- **Contacts**: the people we deal with, including leads and customers, with a filter by status. Open one to see their organization and a timeline of everything that has happened with them: their own activities, plus the activities and stage changes of the deals they are the main contact for.
- **Deals**: the potential sales, with each one's stage, value and close date. Open one to see its details and its timeline. A deal still open after its expected close date stands out, in the table and on its pipeline card.
- **Pipeline**: the deals as cards on a board, one column per stage. Drag a card to another column to change the deal's stage, or within a column to change its place; a card can be dropped anywhere in a column, and it stays where it was dropped. A new deal can be added straight into a column, at that stage. The board shows the total value and expected revenue of the deals still open, each column shows its own, and the figures change as soon as a card moves.

Every table has a search box, columns you can sort by clicking their headings, a way to add a new record, and edit and delete on each row. That's how we add a new deal, a new lead or a new customer. Deleting always asks first, and says what will happen to the records linked to the one being deleted:

- **Deleting an organization** that has contacts or deals asks the user to choose: delete the organization together with all its contacts and deals (and their activities), or delete only the organization and keep its contacts and deals, which are left with no organization.
- **Deleting a contact** always deletes the activities linked only to them. If they are the main contact of any deals, the user chooses: delete those deals too (with their activities), or keep them, left with no main contact.
- **Deleting a deal** deletes its activities and stage-change entries.

From any contact or deal you can log an activity (a note, call or email) and give it a follow-up date. A follow-up shows on the dashboard as a task until it's marked done. Activities can be edited and deleted too. When a deal moves to another stage, including Won or Lost, an entry such as "Moved from Proposal to Negotiation" appears in its timeline and in the dashboard's recent activity by itself.

When a deal moves to Won or Lost, its close date becomes today's date (its actual close date), which can still be edited afterwards. When a deal moves to Won, its main contact's status becomes customer automatically; it can still be changed by hand.

### Four kinds of record

Required fields are marked *required*; everything else is optional.

- **Organization**: a company we do business with. Name (*required*), website, industry and notes. An organization has many contacts and many deals.
- **Contact**: a person we deal with. Name (*required*), email, phone, job title, the organization they belong to (a contact may have none), and a status (lead, qualified or customer). A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal**: a potential sale. Name (*required*), the organization and the main contact it is with, its stage (*required*), its value in US dollars (*required*), its probability of close, and its expected or actual close date. Each stage has a usual probability of close, and a deal takes its new stage's probability when it moves; a probability set by hand is kept until the stage changes. The usual probabilities are:

  | Stage | New | Qualified | Proposal | Negotiation | Won | Lost |
  |---|---|---|---|---|---|---|
  | Probability | 5% | 20% | 40% | 70% | 100% | 0% |

- **Activity**: something that happened, or needs to happen, with a contact or deal. Type (note, call or email, *required*), a description (*required*), when it happened (*required*), and optionally a follow-up date and whether it's done. An activity relates to a contact, a deal, or both: one logged on a deal is also linked to the deal's main contact, so it appears in both timelines.

### Sample data

Accountable comes with realistic sample data, so every screen looks alive the first time it starts: organizations across several industries, contacts at every status, deals at every stage (including deals won and lost over the past 12 months, deals expected to close in the months ahead and a few running late), and activities with some follow-ups due soon and some overdue.

### Look and feel

The look follows Accountable's brand guidelines, which take priority over any general design guidance. The MVP is light mode, designed for a laptop or desktop screen.

The MVP is in English: every label, stage name, status, activity type and the sample data. All the text the user sees is kept in one place, so that adding other languages (French first) later means adding a translation, not rewriting screens.

Dates are written year/month/day, such as `2026/12/15`. Amounts follow the language. In English they are written `$12,500` or `$12,500.50`; French will use `12 500 $` when it is added. The format is kept in one place, so a later setting can let the user choose another one.

## Affected users and systems

- One salesperson, using Accountable on their own computer every day. The rest of the sales team joins later.
- No other systems are involved yet.

## Constraints

- The technology in `docs/TECH_STACK.md`.
- It runs locally with one documented command that works on Mac, Linux and Windows, and needs no internet connection to use.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data, to start again from scratch.
- Not in the MVP: sign-in, user accounts or several users; a dark mode or a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; languages other than English; reports beyond the dashboard; tags or custom fields; changing the pipeline stages or their usual probabilities; importing or exporting data.

## Success criteria

1. Someone non-technical can start Accountable with the one documented command, open it in a browser and land on the dashboard, with sample data on every screen.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each be added, found by searching, sorted, edited and deleted from their tables, and every change is still there after a refresh and after a restart. A record can be saved with only its required fields. Deleting asks first. The reset command brings back the sample data.
3. Deleting an organization or a contact with linked records offers the choices described above, and the linked records end up deleted or left unlinked exactly as chosen.
4. Contacts can be filtered by status, and each record's page shows the records it's linked to.
5. Dragging a deal to another column on the pipeline changes its stage and its probability of close (to the usual probability in the table above), and the deals list shows both. Moving a deal to Won or Lost sets its close date to today, and moving it to Won makes its main contact a customer. A card dropped anywhere in a column, including higher or lower in its own column, stays there after a refresh. The board's and the columns' totals and expected revenue change as soon as the card moves. A deal added in a column starts at that stage, and late deals stand out.
6. An activity or follow-up logged on a contact or deal appears in its timeline, newest first, and so does an entry for each change of stage. A contact's timeline also shows the activities and stage changes of the deals they are the main contact for. Follow-ups show on the dashboard as upcoming or overdue until they're marked done.
7. The dashboard's figures match the data, cover the last 12 months, and reflect a deal marked won or a new follow-up.
8. Dates and amounts are shown in the formats above (`2026/12/15`, `$12,500`) everywhere.
9. Every screen is sharp, modern and professional, and follows the brand. The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline.
10. Before it's called done, someone has used it end to end in a real browser, the way a salesperson would: every section and every action above, each screen checked by eye, with no errors in the browser's console. Passing tests is necessary, but it isn't enough.

## Open questions

- Sign-in, several people sharing the same data, and a record of who did what are for a later intent.
- Making Accountable available to people beyond the computer it runs on is for later too.
- Translating Accountable, starting with French, is for a later intent. The MVP keeps its text in one place to make that easy.
