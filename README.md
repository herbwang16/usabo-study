# usabo-study

A small study app: daily plan, quizzes, spaced review, topic map.

Code only. Questions and progress live in the database behind a login.

Try it with made-up data: https://herbwang16.github.io/usabo-study/?demo

- `js/logic.js`: scheduling, mastery, streak, daily plan. Test with `node --test`.
- `db/schema.sql`: tables and access rules. Test with `python3 tools/db.py -q -t -f db/test_access.sql`.
