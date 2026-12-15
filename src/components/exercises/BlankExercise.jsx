import { useEffect, useState } from "react";
import { BlankSentence, QuestionDots, blankCount, fillSentence, firstAnswer, isRight } from "./blanks.jsx";

/**
 * Khung chung của hai dạng bài có chỗ trống (khoá HSK 3 trở đi):
 *   mode "choose" — Điền từ thích hợp: chọn từ trong ô từ cho sẵn (`options`).
 *   mode "write"  — Viết chữ Hán theo phiên âm: gõ chữ Hán, pinyin hiện trên
 *                   chỗ trống (`blankPinyin`).
 * Mỗi câu một điểm: đúng hết các chỗ trống mới tính đúng.
 *
 * Cùng giao kèo với các dạng cũ (MultipleChoice, ShortAnswer…): báo tiến độ qua
 * onProgress({ answers, submitted, detail }), nộp phần qua onFinish(đúng, mọiCâu).
 */
export default function BlankExercise({ mode, typeLabel, questions, onFinish, saved, onProgress }) {
  const items = Array.isArray(questions) ? questions : [];

  // Bài làm dở lần trước — chỉ dùng khi số câu còn khớp (giảng viên chưa sửa đề).
  const restored = Array.isArray(saved?.answers) && saved.answers.length === items.length ? saved.answers : null;

  // answers[i] = null (chưa kiểm tra) | { values: [..], correct: [bool..], isCorrect }
  const [answers, setAnswers] = useState(() => restored || Array(items.length).fill(null));
  const [current, setCurrent] = useState(() => {
    const i = (restored || []).findIndex((a) => a === null);
    return i === -1 ? 0 : i;
  });
  const [draft, setDraft] = useState([]);
  const [submitted, setSubmitted] = useState(() => Boolean(restored && saved?.submitted));

  // Chuyển câu: ô nhập hiện lại bài đã làm của câu đó (chưa làm -> trống).
  const goTo = (i) => {
    setCurrent(i);
    setDraft(answers[i]?.values || []);
  };

  const describe = (list) =>
    items.map((q, i) => {
      const a = list[i];
      const right = (q.answers || []).map(firstAnswer);
      return {
        correct: Boolean(a && a.isCorrect),
        type: typeLabel,
        question:
          mode === "write"
            ? fillSentence(q.sentence, (q.blankPinyin || []).map((p) => `____（${p}）`))
            : q.sentence,
        pinyin: mode === "choose" && q.options?.length ? `Từ cho sẵn: ${q.options.join(" · ")}` : "",
        yourAnswer: a ? fillSentence(q.sentence, a.values) : "(chưa trả lời)",
        yourPinyin: "",
        correctAnswer: fillSentence(q.sentence, right),
        correctPinyin: q.pinyin || "",
      };
    });

  useEffect(() => {
    onProgress?.({ answers, submitted, detail: describe(answers).filter((_, i) => answers[i] !== null) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers, submitted]);

  if (items.length === 0) return null;

  const q = items[current];
  const n = blankCount(q.sentence);
  const answer = answers[current];
  const checked = answer !== null;
  const allAnswered = answers.every((a) => a !== null);
  const correctCount = answers.filter((a) => a && a.isCorrect).length;
  const ready = Array.from({ length: n }, (_, i) => String(draft[i] || "").trim()).every(Boolean);

  const setBlank = (i, v) =>
    setDraft((d) => {
      const next = [...d];
      next[i] = v;
      return next;
    });

  const check = () => {
    const values = Array.from({ length: n }, (_, i) => String(draft[i] || "").trim());
    const correct = values.map((v, i) => isRight(v, q.answers?.[i]));
    const next = [...answers];
    next[current] = { values, correct, isCorrect: correct.length > 0 && correct.every(Boolean) };
    setAnswers(next);
  };

  const next = () => {
    const nextUnanswered = answers.findIndex((a, i) => i > current && a === null);
    if (nextUnanswered !== -1) goTo(nextUnanswered);
    else if (current < items.length - 1) goTo(current + 1);
  };

  const finishSection = () => {
    setSubmitted(true);
    onFinish(correctCount, describe(answers));
  };

  const blankClass = (i) =>
    "mx-1 align-middle rounded-md text-base focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-100 " +
    (!checked
      ? "border-b-2 border-primary-dark bg-primary/10"
      : answer.correct[i]
        ? "border-b-2 border-green-500 bg-green-50 text-green-800"
        : "border-b-2 border-red-400 bg-red-50 text-red-700");

  return (
    <div>
      <QuestionDots count={items.length} current={current} results={answers} onGo={goTo} />

      <p className="text-xs text-gray-500 mb-2">
        Câu {current + 1}/{items.length}
      </p>

      {mode === "choose" && q.options?.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-3">
          {q.options.map((w, i) => (
            <span key={i} className="px-2.5 py-1 rounded-lg border border-gray-200 bg-gray-50 text-sm">
              <span className="text-gray-400 mr-1">{String.fromCharCode(65 + i)}.</span>
              {w}
            </span>
          ))}
        </div>
      )}

      <p className={"font-medium mb-3 " + (mode === "write" ? "leading-[3.4rem]" : "leading-10")}>
        <BlankSentence
          sentence={q.sentence}
          render={(i) =>
            mode === "choose" ? (
              <select
                value={checked ? answer.values[i] : draft[i] || ""}
                disabled={checked}
                onChange={(e) => setBlank(i, e.target.value)}
                aria-label={`Chỗ trống ${i + 1}`}
                className={blankClass(i) + " px-1.5 py-0.5"}
              >
                <option value="">— chọn —</option>
                {(q.options || []).map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            ) : (
              <span className="inline-flex flex-col items-center align-middle">
                <span className="text-xs leading-4 text-primary-dark font-normal">{q.blankPinyin?.[i]}</span>
                <input
                  value={checked ? answer.values[i] : draft[i] || ""}
                  disabled={checked}
                  onChange={(e) => setBlank(i, e.target.value)}
                  lang="zh"
                  aria-label={`Viết chữ Hán cho "${q.blankPinyin?.[i] || ""}"`}
                  className={blankClass(i) + " w-24 text-center px-1.5 py-0.5"}
                />
              </span>
            )
          }
        />
      </p>

      {checked && (
        <div className={"rounded-lg p-3 mb-3 text-sm " + (answer.isCorrect ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700")}>
          <span className="block mb-1">{answer.isCorrect ? "Chính xác!" : "Chưa đúng — đáp án:"}</span>
          <span className="block text-gray-900">{fillSentence(q.sentence, (q.answers || []).map(firstAnswer))}</span>
          {q.pinyin && <span data-py className="block text-xs text-gray-500 mt-0.5">{q.pinyin}</span>}
        </div>
      )}

      {!checked && (
        <button
          onClick={check}
          disabled={!ready}
          className="w-full py-2 rounded-lg font-medium bg-primary hover:bg-primary-dark text-gray-900 disabled:opacity-40"
        >
          Kiểm tra
        </button>
      )}

      {checked && !allAnswered && (
        <button onClick={next} className="w-full py-2 rounded-lg font-medium bg-primary hover:bg-primary-dark text-gray-900">
          Câu tiếp theo
        </button>
      )}

      {allAnswered && !submitted && (
        <button onClick={finishSection} className="w-full py-2 rounded-lg font-medium bg-primary hover:bg-primary-dark text-gray-900">
          Hoàn thành phần này
        </button>
      )}

      {submitted && (
        <p className="text-xs text-gray-400 text-center mt-2">
          Đã hoàn thành {items.length}/{items.length} câu — bấm vào số câu bên trên để xem lại.
        </p>
      )}
    </div>
  );
}
