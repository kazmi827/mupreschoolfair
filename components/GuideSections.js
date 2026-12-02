// GuideSections — generic parent guidance for a school page.
// Everything here is GENERAL advice for visiting / choosing / enrolling
// at any preschool. Nothing is claimed about THIS school: tuition,
// hours, ratios, availability and curriculum are not in the source data
// and are never stated here. Each section says so where it matters.
//
// Props:
//   school: {
//     name, src, city, state, programType,
//     lowestGrade, highestGrade,  // e.g. "PK", "K", "5"
//     prek, total,                // numbers (Head Start: prek = funded slots)
//     ages, grantee,              // Head Start only
//     ratio?: number|null        // pupils per teacher — ONLY if the
//                                // integrator passes it in; the ratio
//                                // paragraph in section (d) is omitted
//                                // entirely when it is absent.
//   }
// src is "pss" (private), "ccd" (public) or "hs" (Head Start).

const TOUR_CHECKLIST = [
  "How do teachers talk with the children — do they get down to the child's eye level and listen?",
  "Do the children look settled and busy, or bored and restless?",
  "Is the classroom calm, organised and full of things at child height?",
  "What does the outdoor space look like, and how often do children use it?",
  "What does a typical day look like — how much free play, and how much structured time?",
  "How are meals and snacks handled, and how are allergies managed?",
  "What happens when a child is sick — who calls you, and when?",
  "How will the school keep you updated — daily notes, an app, or a quick chat at pick-up?",
  "How are new children settled in during the first weeks?",
  "What happens if your child is upset — who comforts them, and how?",
];

const ENROLL_QUESTIONS = [
  "What is the tuition, and what exactly does it cover?",
  "What are the hours, and is there before- or after-care?",
  "Is there a place available for my child's age group right now?",
  "Is there a waitlist — and how does it work?",
  "What is the enrollment process, and is there a registration fee?",
  "What is the notice period if we need to leave?",
  "What should my child bring on the first day?",
];

export default function GuideSections({ school }) {
  const s = school || {};
  const isHs = s.src === "hs";
  const place = isHs ? "center" : "school";
  const prekWord = isHs ? "funded slots" : "pre-K pupils";
  const grades =
    s.lowestGrade && s.highestGrade
      ? `${s.lowestGrade}–${s.highestGrade}`
      : null;

  return (
    <div className="guide-sections">
      <p className="guide-note">
        <strong>General guidance, not school-specific advice.</strong> The
        sections below apply to any preschool visit. They describe what to
        look for and what to ask — they do not describe this {place}, because
        tuition, hours, ratios and availability are not listed for this {place}.
      </p>

      <div className="guide-grid">
        <section className="guide-card" aria-labelledby="guide-tour">
          <h3 id="guide-tour">Tour checklist — what to look for on a visit</h3>
          <p>
            A short visit tells you more than any listing. Use these
            questions while you walk around:
          </p>
          <ul>
            {TOUR_CHECKLIST.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="guide-card" aria-labelledby="guide-choose">
          <h3 id="guide-choose">How to choose a preschool</h3>
          <p>
            Start with fit, not with rankings. A good preschool is one your
            child is happy to go back to: warm teachers, a calm room, and a
            daily routine you understand.
          </p>
          <p>
            Then check the logistics — the drive at drop-off time, the
            hours, and whether the program type matches what you want
            (a standalone early-childhood center feels different from a
            pre-K class inside a larger school). Smaller groups usually
            mean more attention per child, so ask about group sizes on
            the tour.
          </p>
          <p>
            <strong>Note:</strong> student-teacher ratios, fees and hours
            for this {place} are not published on this page unless they
            appear in its facts table above — ask the {place} directly.
          </p>
        </section>

        <section className="guide-card" aria-labelledby="guide-enroll">
          <h3 id="guide-enroll">Questions to ask when you enroll</h3>
          <p>
            The {place} can answer these — they are not in our data, so
            ask them before you sign anything:
          </p>
          <ul>
            {ENROLL_QUESTIONS.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="guide-card" aria-labelledby="guide-numbers">
          <h3 id="guide-numbers">What the numbers on this page mean</h3>
          <p>
            <strong>Pre-K {prekWord} vs total pupils.</strong>{" "}
            {isHs ? (
              <>
                This {place} has {s.prek != null ? s.prek : "a listed number of"}{" "}
                funded slots — places the program is funded to fill. Funded
                slots are not enrolled pupils, so do not compare them
                directly with pupil counts at other schools.
              </>
            ) : (
              <>
                This {place} enrolled {s.prek != null ? s.prek : "a listed number of"}{" "}
                pre-K pupils
                {s.total != null
                  ? ` out of ${s.total} pupils in total`
                  : ""}
                . The pre-K pupils are the youngest group; the rest of the
                school teaches older grades.
              </>
            )}
          </p>
          {s.ratio != null && (
            <p>
              <strong>Student-teacher ratio.</strong> The ratio shown in
              the facts table ({s.ratio} pupils per teacher) is the number
              of pupils for each teacher across the school. A lower ratio
              generally means more adult attention per child, but it is a
              school-wide average — ask how big your child&apos;s actual
              class group will be.
            </p>
          )}
          {grades && (
            <p>
              <strong>Grades {grades}.</strong> The grade range is the
              lowest and highest grade the school teaches, from
              prekindergarten upward. A school teaching grades {grades}{" "}
              is not a pre-K-only school unless both ends are
              prekindergarten.
            </p>
          )}
          {isHs && (
            <p>
              <strong>Funded slots vs pupils.</strong> Head Start reports
              funded slots, not enrollment. A center with 60 funded slots
              is funded for 60 places; how many children are enrolled on
              any given day can differ, and the center can tell you
              current availability.
            </p>
          )}
          <p>
            <strong>What is not here.</strong> Tuition, hours, capacity,
            curriculum, ratings and reviews are not listed for this {place} and
            are never shown on this page.
          </p>
        </section>
      </div>
    </div>
  );
}
