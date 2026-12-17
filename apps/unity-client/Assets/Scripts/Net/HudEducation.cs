using System;
using System.Collections.Generic;
using UnityEngine;

namespace ProjectLife.Net
{
    [Serializable] public class CourseProgress { public string course; public bool enrolled, failed; public int lessons, today; }
    [Serializable] public class EducationDocument { public string id; }
    [Serializable] public class OpenLesson { public string id, course; }
    [Serializable] public class ExamQuestion { public string text; public string[] choices; }
    [Serializable] public class OpenExam { public string id, course; public ExamQuestion[] questions; }
    [Serializable] public class LastExam { public string course; public int score; public bool passed; }
    [Serializable] public class EducationView { public EducationDocument[] documents; public CourseProgress[] progress; public OpenLesson lesson; public OpenExam exam; public LastExam lastExam; }

    /// <summary>
    /// The "Eğitim" panel: the courses of the school, university, police or job-centre building the character stands in. Enrolling,
    /// lessons, the exam and the document are all the server's; this only shows them and sends one request per tap.
    /// </summary>
    public partial class HudView
    {
        readonly List<int> answers = new(); string answeringExam;
        public string LearnKey { get; private set; }
        /// <summary>Names of the documents the character holds, as the panel lists them.</summary>
        public string[] DocumentsList { get; private set; } = new string[0];

        static string[] DocumentNames(EducationView e, EducationRules rules)
        {
            var names = new List<string>();
            foreach (var d in e.documents ?? new EducationDocument[0])
            {
                string name = d.id; foreach (var n in rules.documents ?? new NamedPart[0]) if (n.id == d.id) name = n.name;
                names.Add(name);
            }
            return names.ToArray();
        }

        void DrawLearn(LifeSummary l)
        {
            bool shown = open == "learn";
            if (life != null) life.WantEducation = shown;
            if (!shown) return;
            var e = life?.Education; string place = world != null && world.IsRoom ? world.HoodId : "";
            bool exam = e?.exam != null && !string.IsNullOrEmpty(e.exam.id), lesson = e?.lesson != null && !string.IsNullOrEmpty(e.lesson.id);
            if (!exam) { answers.Clear(); answeringExam = null; }
            else if (answeringExam != e.exam.id) { answers.Clear(); answeringExam = e.exam.id; }
            var key = place + "|" + (e == null ? "none" : (exam ? "x" + e.exam.id + answers.Count : "") + (lesson ? "l" + e.lesson.id : "") + string.Join(",", Array.ConvertAll(e.progress ?? new CourseProgress[0], p => p.course + p.lessons + p.enrolled + p.failed + p.today)) + (e.documents?.Length ?? 0) + (e.lastExam?.course) + e.lastExam?.score);
            LearnKey = key;
            if (!Fresh("learn", key, out var card)) return;
            Forget("learn:");
            Heading(card, "Eğitim");
            if (e == null) { Says(card, "Yükleniyor…"); Done("learn", card); return; }
            var rules = GameConfig.Data.education;
            DocumentsList = DocumentNames(e, rules);
            Row(card, "Belgelerim", small: DocumentsList.Length == 0 ? "Henüz belgen yok." : string.Join(", ", DocumentsList));
            if (exam) ExamQuestion(card, e.exam);
            else if (lesson) LessonOpen(card, e.lesson, rules);
            else Courses(card, e, place, rules);
            Done("learn", card);
        }

        static CourseProgress Mine(EducationView e, string course) { foreach (var p in e.progress ?? new CourseProgress[0]) if (p.course == course) return p; return null; }
        static bool Has(EducationView e, string course) { foreach (var d in e.documents ?? new EducationDocument[0]) if (d.id == course) return true; return false; }

        void Courses(Card c, EducationView e, string place, EducationRules rules)
        {
            if (e.lastExam != null && !string.IsNullOrEmpty(e.lastExam.course))
                Says(c, "Son sınav: " + e.lastExam.score + " / " + GameConfig.Data.education.passMark + "+ doğru, " + (e.lastExam.passed ? "geçtin." : "geçemedin; dersleri yeniden yapıp tekrar dene."), 44);
            int shown = 0;
            foreach (var course in rules.courses)
            {
                if (course.campus != place) continue;
                shown++; var mine = Mine(e, course.id); var id = course.id;
                if (Has(e, id)) { Row(c, course.name, small: "Belge alındı: " + course.docName); continue; }
                if (mine == null || !mine.enrolled)
                {
                    Row(c, course.name, "Kayıt · " + Money(course.feeMinor), () => _ = life.Enroll(id), "learn:enroll:" + id, small: course.institution + " · " + course.lessons + " ders · " + course.minAge + "+ yaş");
                    continue;
                }
                if (mine.lessons >= course.lessons && !mine.failed)
                    Row(c, course.name, "Sınava gir", () => _ = life.StartExam(id), "learn:exam:" + id, small: "Dersler bitti (" + mine.lessons + " / " + course.lessons + ")");
                else
                    Row(c, course.name, mine.failed ? "Yeniden ders" : "Ders başlat", () => _ = life.StartLesson(id), "learn:lesson:" + id, small: "Ders " + mine.lessons + " / " + course.lessons + " · bugün " + mine.today + " / " + course.perDay);
            }
            if (shown == 0) Says(c, "Burada kurs yok. Okul, üniversite, polis akademisi ya da iş merkezi gibi eğitim binalarına git.", 64);
        }

        void LessonOpen(Card c, OpenLesson lesson, EducationRules rules)
        {
            Row(c, "Ders sürüyor", small: "Süre dolunca dersi bitir; çok erken basarsan sunucu bekletir.");
            var id = lesson.id;
            Press(c.content, "Dersi bitir", 20, c.y, c.width - 40, Touch, () => _ = life.FinishLesson(id), "learn:finish", true); c.y += Touch + 8;
            Press(c.content, "Vazgeç", 20, c.y, c.width - 40, Touch, () => _ = life.CancelLesson(id), "learn:cancel", false); c.y += Touch + 8;
        }

        void ExamQuestion(Card c, OpenExam exam)
        {
            int n = answers.Count, total = exam.questions?.Length ?? 0;
            Row(c, "Sınav · soru " + Math.Min(n + 1, total) + " / " + total);
            if (n >= total) { Says(c, "Cevaplar gönderiliyor…"); return; }
            var q = exam.questions[n]; Says(c, q.text, 70);
            for (int i = 0; i < q.choices.Length; i++)
            {
                int pick = i; var examId = exam.id;
                Press(c.content, q.choices[i], 20, c.y, c.width - 40, Touch + 8, () => Answer(examId, total, pick), "learn:answer:" + i, false, 14); c.y += Touch + 14;
            }
        }

        void Answer(string examId, int total, int pick)
        {
            if (answeringExam != examId) return;
            answers.Add(pick);
            if (answers.Count >= total) _ = life.SubmitExam(examId, answers.ToArray());
            if (cards.TryGetValue("learn", out var c)) c.drawn = null;   // draw the next question at once
        }
    }
}
