# Requirements: Startup Pulse

Startup Pulse is a live audience voting app for a startup event. The audience scans a QR code, votes on one poll from a phone, and the presenter shows live results on a big screen.

## Poll (fixed for this release)

Question: **Which experiment would you run first?**

| Id | Option |
|----|--------|
| A | Display estimated delivery dates at checkout |
| B | Send automated order tracking emails |
| C | Introduce an AI customer service assistant |

## Glossary

- **Session**: a browser session, identified by a random id stored in `sessionStorage`.
- **Participant**: a session that has opened the voting page for a poll.
- **Presenter**: the person running the event, who holds the presenter key.

## Participant requirements

1. **Join by QR code.** When a participant scans the presenter's QR code, the voting page for the poll opens without sign-in.
2. **Mobile responsive.** The voting page is usable from 320px wide upward, with tap targets of at least 48px.
3. **One vote per session per poll.** The system accepts at most one vote from a session for a poll. A repeat attempt, including from a second tab sharing the session, is rejected and does not change results.
4. **Vote confirmation.** After a successful vote the participant sees a confirmation naming the option they chose. Reloading the page in the same session shows the confirmation instead of the options.
5. **Closed poll.** If voting is closed, options are disabled and the participant sees a "Voting is closed" message. Votes sent after closing are rejected.
6. **Errors.** Network or server errors show a message and let the participant retry. A failed vote does not count as voted.

## Presenter requirements

7. **Large QR code.** The presenter page shows a QR code that encodes the participant URL, sized to be scanned from the back of a room, with the URL shown as text.
8. **Live results.** Results update without a manual refresh, within 3 seconds of a vote.
9. **Total participants.** The page shows the number of participants and the total number of votes.
10. **Animated horizontal bars.** Each option has a horizontal bar whose width is its share of votes. Width, count and percentage animate on change. Users with `prefers-reduced-motion` get no animation.
11. **Close voting.** The presenter can close voting after a confirmation step. Closing is irreversible in this release and requires the presenter key. A request without a valid key is rejected with 403.
12. **Persistence.** Votes, participants and poll status are stored in DynamoDB. Refreshing the presenter page, or reopening it on another device with the key, shows the same results and status.
13. **Presenter access.** The presenter page asks for the presenter key once per browser session. Participants never receive the key.

## Non-functional requirements

14. **Consistency.** Vote counts are updated atomically with the one-vote check, so concurrent votes are never lost or double counted.
15. **Stack.** React and TypeScript front end on AWS Amplify Hosting. AWS Lambda behind Amazon API Gateway. Amazon DynamoDB for storage.
16. **Design.** Clean white and purple visual style inspired by Kiro. Text meets WCAG AA contrast.
17. **Accessibility.** Results are exposed to assistive technology (progress semantics, live region for totals).
18. **Testing.** Automated tests cover the API handlers, the DynamoDB repository logic, and the key front end behaviors.
19. **Scale.** Designed for a few hundred concurrent participants polling every 2 seconds.

## Out of scope

- Winner reveal feature (explicitly deferred).
- Multiple polls, poll creation UI, reopening a closed poll.
- Participant authentication, and defense against a determined user clearing session storage to vote again. One vote per browser session is the stated rule.
