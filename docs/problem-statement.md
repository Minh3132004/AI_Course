# Problem Statement – Nhom01

> One page maximum. Due end of Session 1 (M0). Commit as `docs/problem-statement.md`.

## Team
| Name | Student ID | Starting role |
|------|-----------|---------------|
| Lê Trần Nhật Huy | DE180335 | Product/Spec owner |
| Vũ Bình Minh | DE180352 | Tech lead |
| Phan Trung Hiếu | DE180347 | QA/Test lead |
| Ngụy Như Phan Nguyên | DE180402 | Security & DevOps lead |
| Nguyễn Xuân Trường | DE190310 | Reviewer (5th member) |

## 1. Who is the user?
Undergraduate Software Engineering students at FPT University (Years 1–3) taking exam-heavy or lab-heavy courses (e.g. `PRO192`, `CSD201`, `PRJ301`, `SWP391`) who want small, focused study sessions (3–6 people) on campus or online before practical exams and project milestones.

## 2. What is their pain?
Today, students post "looking for study group" messages in large Zalo/Facebook groups or Discord channels. Messages get buried within minutes, schedules clash, there is no clear seat limit or topic agenda, and attendees often show up without knowing what to prepare or leave without a summary. From our own experience across 3 semesters (and talking to classmates in the same cohort), forming a reliable 4-person study session takes 30–60 minutes of back-and-forth chat and still suffers from last-minute no-shows.

## 3. Proposed solution
**StudyCrew** is a lightweight web app (React + TypeScript + Node.js + PostgreSQL) where students create, discover, and join structured campus study sessions by course code and time slot. Each session has a host, topic agenda, location/meeting link, seat cap, and participant list (host-only edit/close permissions). After a session, the host can paste raw notes and use an LLM-powered **Recap & Quick Quiz** feature to generate a 5-question practice quiz and action checklist for everyone who attended.

## 4. Why now / why us?
All five team members are FPT SE students who face this exact problem every exam block, so we have direct access to real users for testing and feedback. The scope fits cleanly into 9 weeks (2+ core entities: `StudySession`, `Registration`, `SessionRecap`; auth + owner-only permissions; 1 LLM feature) and can naturally expand into **EXE101** with tutor matching, campus room availability, and attendance reputation.

## 5. First guess at the main user flow
1. Sign up / sign in with student email.
2. Browse or filter open study sessions by course code (`CSD201`, `PRJ301`, etc.) and date.
3. Create a new study session (course, topic, time, location, max seats) or join an existing session with one click.
4. Host manages attendees and marks the session as completed.
5. Host pastes session notes → clicks **Generate Recap & Quiz** → attendees review the summary and practice questions.

## 6. Risks and open questions
- **Cold start / low supply:** Students won't return if there are few active sessions. *Open question:* Should we seed sessions with class representatives or support sharing a public invite link directly into Zalo/Discord?
- **No-shows:** Free sign-ups can lead to empty seats. *Open question:* Is a simple "confirm 2 hours before" toggle enough for MVP?
- **LLM cost & hallucinated quiz answers:** Calling an LLM API requires rate-limiting and a disclaimer that generated questions are study aids, not official exam keys.

