# Sprints

The Boards view answers where a card is. This one answers what is in a sprint and what happens to it next: every sprint a board has, the work each one carries, and every action a sprint has, on one screen.

![The Sprints view: a board's sprints with the work in each](images/sprints-01-view.png)

## The list

Pick a **Board** and the sprints appear as a tree: a sprint, and the issues in it beneath. The board's unassigned work is folded in as a row of its own, so nothing on the board is missing from this page. Boards, Sprints and Reports share one board choice, so the board picked in one is the board the others open on.

Each sprint takes two lines. The first has its name, its state, its dates and, while it runs, the day it is on and the days left. The second has its goal and a bar of the work done, with the figures written beside it: points done out of the sprint's points, points left, and cards done out of its cards. When nothing in the sprint is estimated, the figures count cards. A thin line on the bar marks today, so a fill that reaches past the line is ahead of the calendar.

A planned sprint says what it holds and draws no bar. A closed sprint shows what is done but not what is left, because its cards' statuses have moved on since it closed; the sprint report has the figures as they stood at the close. A closed sprint whose cards have not been read yet says so instead of drawing a bar at zero.

Open a sprint and its issues are listed in board order, each subtask under its parent, with the same columns as the Backlog: type, key, summary, status, assignee and points. When a sprint's figures leave something out, because some of its cards are not in the cache or the view stopped short of drawing them all, a note under the list says which sprint and how many.

**Show closed** brings closed sprints back into the list. They are hidden by default.

Below the board picker is the same **Type**, **Status** and **Assignee** row the [Backlog](01-backlog.md#find-issues) has. It narrows the cards drawn under each sprint, which is how you read what one person is carrying across several sprints at once. Every sprint stays in the list whether or not the filter left it anything, and each sprint's own figures go on describing the sprint rather than the filtered view of it. A checked card that the filter hides leaves the selection with it, so a move can never touch a card you cannot see.

## Publish or export the sprints

The three buttons under the filter bar publish a Confluence page, save a spreadsheet or save a deck of the sprints on screen. Each sprint is one section: state, dates, goal, committed and done points, and the issues the filter keeps. Board backlog is not a sprint and is left out. Turn on Show closed sprints first if you want closed ones in it.

Committed here is what the sprint holds now. The sprint report has what it held when it started. When the list is shorter than the sprint, the section says so.

## Move work between sprints

Select issues with **Space**, or with the checkbox, and extend the selection with **Shift** and an arrow. A bar appears with the count and a destination: another sprint, or **The backlog**. Moving them is an ordinary queued change, exactly like dragging a card on the board.

An issue the cache does not hold is skipped rather than guessed at, and the bar says how many of the selected cards actually moved.

## Create, start, complete

Each sprint's menu carries what it can do in its current state:

- **New sprint** drafts one on this board. A draft is marked as such and exists only here until Commit creates it in Jira.
- **Edit sprint…** changes the name, the goal and the dates. TAM warns before a name that duplicates another sprint's, and before an end date that moves.
- **Start sprint…** is offered for a future sprint, **Complete sprint…** for the active one. Both open the same dialogs the board uses.
- **Delete sprint…** is offered for a sprint that is not running.

Everything in that list is queued. A deletion says so plainly: Commit deletes the sprint in Jira, Jira moves its issues back to the backlog, and the issues themselves are not deleted. Until you commit, the deletion can be discarded from Pending changes; after, it cannot be undone.

Deleting a **draft** touches nothing in Jira. The cards moved into it go back where they came from.

Where TAM cannot be sure of a sprint's size, it says "at least" rather than quoting a number that might be low: some of its issues are outside the cache, the list was cut short, or a queued move has already taken cards in or out.

## The detail panel

Select any issue in the tree and the panel opens beside it, the same one the [Backlog](01-backlog.md) uses, with the same editable fields.

## What the banner says

A write leaves a sentence above the list: how many cards moved and where, or what a sprint action did. It is also where the reason appears when something was refused, since the dialog that asked closes on success.
