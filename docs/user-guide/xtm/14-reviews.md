# Reviews

A review session is a meeting where a test leader goes through a set of tests and decides, for each one, whether it is ready. You prepare the session, run it one test at a time, and close it. Closing turns every decision into pending changes, so nothing reaches Jira until you commit. Open it from the **Reviews** tab or the **View** menu.

## Prepare a session

1. Click **New session**. The form starts with the settings of your last session in this profile, so a recurring review only needs a new title.
2. Fill in the title, the facilitator and the participants. The facilitator's name is the reviewer on each test's review comment.
3. Tick the statuses the session reviews, for example **Open** and **To Do**. A test in any other status cannot be added. With no status ticked, a test in any status can be added.
4. Pick the **Test Plan** that approved tests are added to, or leave it at **None**. The field is there only on a backend with Test Plans.
5. Set what each outcome does:
   - **When a test is approved**: the status to move it to, labels to add and fix versions to add. Separate fix versions with commas, since a version name can contain spaces.
   - **When a test needs rework**: the status to move it to and a label to add.

   Leave a status at **Keep the current status** to change only the labels.
6. Click **Create session**. It is saved as a draft.

![A draft session with its settings](images/reviews-03-draft.png)

## Add tests

There are two ways to add tests to a draft or running session:

- In **Browse**, tick the tests and click **Add to review…** in the bulk toolbar. Pick an open session, or **New session…** to start one with the settings of the last.
- In the draft session, type or paste keys into **Add tests by key** and click **Add**.

![Adding a Browse selection to a review](images/reviews-01-add-from-browse.png)

A test is refused if it is not in your synced tests or its status is not one the session reviews. The refused tests are listed with the reason, and the rest are added. Each added test keeps the summary and status it had when it was added.

![One test refused because of its status](images/reviews-02-added.png)

Click **Remove** on a row to take a test out again. When the list is ready, click **Start review**.

## Run the review

The running session shows the list of tests at the top, the decision for the current test below it, and the test's detail panel on the right: fields, steps, preconditions, requirements and dataset. The panel is read only here.

For each test:

1. Pick **Approve**, **Needs rework** or **Defer**. Approve and Needs rework fill the outcome from the session's settings, and you can change it for this test.
2. Add remarks. They become the text of the review comment on the test.
3. Click **Save and next**, or **Save** to stay on the test.

Click a test in the list to go back to it. A decision can be changed until the session is closed. The footer counts how many tests are decided.

![Deciding on a test with its detail beside it](images/reviews-04-run.png)

## Close the session

Click **Close session…** and confirm.

![The close confirmation](images/reviews-05-close-confirm.png)

For each test:

| Decision | What is queued |
|---|---|
| Approve | The status transition, the labels and fix versions, an approved review comment with the remarks, and membership of the session's Test Plan |
| Needs rework | The status transition, the label, and a rejected review comment with the remarks |
| Defer, or no decision | Nothing |

Before queuing anything, XTM checks each test against Jira:

- A test whose status has changed since it was added is skipped.
- A test whose move to the target status is not offered by its workflow, or asks for fields on a transition screen, is skipped. Move that test from its own detail panel.

If Jira cannot be reached for that check, the close stops and the session stays open.

The queued changes are in the **Pending** list. Commit them as usual.

## Closed sessions

A closed session is read only. It shows who took part, the Test Plan and when it closed, and a row per test with the decision, the outcome, and **Queued**, **No change** or the reason the test was skipped. Closed sessions stay in the list as the history of your reviews and cannot be deleted. A draft or running session can be deleted with **Delete**.

![A closed session's record](images/reviews-06-closed.png)

## Export to Excel

Tick sessions in the list and click **Export to Excel**. The workbook has a **Sessions** sheet with one row per session and its decision counts, then one sheet per session with each test's decision, remarks and outcome.
