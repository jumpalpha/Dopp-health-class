// grades_t2.js — the T2 2026-27 Schoology assignment list for the Grade Calculator (grade_calculator.html).
// Keep in step with Schoology (course "DC Health: 1(A), 5(A), 2(A), 4(A), 6(A)"). Grades = cumulative points (no weights).
// src tells the page where it can find the student's score on doppsclass.com:
//   cw:N  Unit N Classwork (turned in) -> final % x points     ch:N  Chapter N Test best % x points
//   ut:N  Unit N Test best % x points                          fe    Final Exam best % x points
//   cl    Checklist % x points (3 x %)                         none  the student types their Schoology score
//   pf:K  approved proof (proof.html) % x points               op    Outcomes Paper (turned in) prescreen expected %    fin   Financial submitted on the site = 100% until graded    fg    Four Generations (turned in) estimate %    fc    Family Chart (turned in) estimate %    gc    Goal Writing (turned in) coach estimate %    tt    25 Things score (list 35 + notes 15) % x points    wc    Weight Control certificate turned in: 100%, stamped half points 50%    rc    Reading Check certificate turned in: 100% (level/speed never count)
window.GRADES_T2 = {
  term: '2026-T2',
  updated: '2026-12-14 (Thu/Fri due dates moved to Wednesday)',
  items: [
    { n: '00a - Part 1: CSI Sign-up (proof)', cat: 'Classwork', pts: 10, due: '2026-12-10', src: 'pf:csi' },
    { n: '00b - Part 2: Advanced Opportunities Sign-up (proof)', cat: 'Classwork', pts: 10, due: '2026-12-10', src: 'pf:ao' },
    { n: '00c - Reading Check', cat: 'Classwork', pts: 5, due: '2026-12-10', src: 'rc' },
    { n: 'Magic School - Image Maker', cat: 'Classwork', pts: 10, due: '2026-12-10', src: 'pf:imagemaker' },
    { n: '01 - 16 Personalities', cat: 'Projects', pts: 50, due: '2026-12-10', src: 'pf:personalities' },
    { n: 'Chapter 1 Test (doppsclass)', cat: 'Tests', pts: 100, due: '2026-12-10', src: 'ch:1' },
    { n: '02 - 25 Things About Me', cat: 'Classwork', pts: 50, due: '2026-12-15', src: 'tt' },
    { n: 'Chapter 2 Test (doppsclass)', cat: 'Tests', pts: 100, due: '2026-12-15', src: 'ch:2' },
    { n: '04 - Unit 1 (Chapter 1 & 2) - Classwork', cat: 'Classwork', pts: 100, due: '2026-12-15', src: 'cw:1' },
    { n: 'Unit 1 Test (doppsclass)', cat: 'Tests', pts: 200, due: '2026-12-15', src: 'ut:1' },
    { n: 'Chapter 3 Test (doppsclass)', cat: 'Tests', pts: 100, due: '2027-01-05', src: 'ch:3' },
    { n: '09 - Goal Writing', cat: 'Classwork', pts: 100, due: '2026-12-16', src: 'gc' },
    { n: 'Chapter 4 Test (doppsclass)', cat: 'Tests', pts: 100, due: '2027-01-06', src: 'ch:4' },
    { n: 'Chapter 5 Test (doppsclass)', cat: 'Tests', pts: 100, due: '2027-01-11', src: 'ch:5' },
    { n: '8 - Unit 2 (Chapter 3, 4 & 5) - Classwork', cat: 'Classwork', pts: 150, due: '2027-01-11', src: 'cw:2' },
    { n: 'Unit 2 Test (doppsclass)', cat: 'Tests', pts: 200, due: '2027-01-11', src: 'ut:2' },
    { n: 'Chapter 6 Test (doppsclass)', cat: 'Tests', pts: 100, due: '2027-01-13', src: 'ch:6' },
    { n: 'Chapter 7 Test (doppsclass)', cat: 'Tests', pts: 100, due: '2027-01-20', src: 'ch:7' },
    { n: 'Chapter 8 Test (doppsclass)', cat: 'Tests', pts: 100, due: '2027-01-25', src: 'ch:8' },
    { n: 'Chapter 9 Test (doppsclass)', cat: 'Tests', pts: 100, due: '2027-01-27', src: 'ch:9' },
    { n: '11 - Unit 3 (Chapters 6,7,8,9) - Classwork', cat: 'Classwork', pts: 200, due: '2027-01-27', src: 'cw:3' },
    { n: 'Unit 3 Test (doppsclass)', cat: 'Tests', pts: 200, due: '2027-01-27', src: 'ut:3' },
    { n: '18 - Family Relationship Chart - Unit 3', cat: 'Projects', pts: 100, due: '2027-01-27', src: 'fc' },
    { n: '19 Four Generations - Family Searching', cat: 'Projects', pts: 100, due: '2027-01-27', src: 'fg' },
    { n: 'Chapter 10 Test (doppsclass)', cat: 'Tests', pts: 100, due: '2027-02-01', src: 'ch:10' },
    { n: 'Chapter 11 Test (doppsclass)', cat: 'Tests', pts: 100, due: '2027-02-03', src: 'ch:11' },
    { n: '22 - Weight Control Project', cat: 'Projects', pts: 100, due: '2027-02-03', src: 'wc' },
    { n: 'Chapter 12 Test (doppsclass)', cat: 'Tests', pts: 100, due: '2027-02-09', src: 'ch:12' },
    { n: '15 - Unit 4 (Chapters 10, 11, &12) - Classwork', cat: 'Classwork', pts: 150, due: '2027-02-09', src: 'cw:4' },
    { n: 'Unit 4 Test (doppsclass)', cat: 'Tests', pts: 200, due: '2027-02-09', src: 'ut:4' },
    { n: '20 - P.S.A. Video', cat: 'Projects', pts: 100, due: '2027-02-09', src: 'pf:psa' },
    { n: '21 - Financial Health Planning', cat: 'Projects', pts: 100, due: '2027-02-09', src: 'fin' },
    { n: 'Chapter 13 Test (doppsclass)', cat: 'Tests', pts: 100, due: '2027-02-10', src: 'ch:13' },
    { n: 'Chapter 14 Test (doppsclass)', cat: 'Tests', pts: 100, due: '2027-02-17', src: 'ch:14' },
    { n: 'Chapter 15 Test (doppsclass)', cat: 'Tests', pts: 100, due: '2027-02-23', src: 'ch:15' },
    { n: 'Chapter 16 Test (doppsclass)', cat: 'Tests', pts: 100, due: '2027-02-24', src: 'ch:16' },
    { n: 'Chapter 27 Test (doppsclass)', cat: 'Tests', pts: 100, due: '2027-02-24', src: 'ch:27' },
    { n: '17 - Unit 5 (Ch 13, 14, 15, 16 & 27) - Classwork', cat: 'Classwork', pts: 250, due: '2027-02-24', src: 'cw:5' },
    { n: 'Unit 5 Test (doppsclass)', cat: 'Tests', pts: 200, due: '2027-02-24', src: 'ut:5' },
    { n: '00 - Poster (Optional)', cat: 'Projects', pts: 100, due: '2027-02-24', src: 'pf:poster' },
    { n: '28 - Wellness Final Outcomes Paper', cat: 'Projects', pts: 200, due: '2027-03-02', src: 'op' },
    { n: 'Final Exam (doppsclass)', cat: 'Tests', pts: 400, due: '2027-03-03', src: 'fe' },
    { n: 'Doppsclass.com "Checklist" Progress', cat: 'Classwork', pts: 300, due: '2027-03-03', src: 'cl' }
  ]
};
