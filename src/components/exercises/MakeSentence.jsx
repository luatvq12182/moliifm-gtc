import { useEffect, useState } from "react";
import { api } from "../../lib/apiClient.js";
import { resolveUploadUrl } from "../../lib/mediaUrl.js";
import { QuestionDots } from "./blanks.jsx";

const VERDICT = {
  dat: { label: "Đạt", cls: "bg-green-100 text-green-800" },
  gan_dat: { label: "Gần đạt", cls: "bg-amber-100 text-amber-800" },
  chua_dat: { label: "Chưa đạt", cls: "bg-red-100 text-red-700" },
};

// Câu phải kết thúc bằng dấu câu (。？！…), cho phép ngoặc / nháy đóng sau đó.
const ENDS_WITH_PUNCT = /[。！？!?.…～~][”’」』）)"']*$/;
const missingEndPunct = (text) => !ENDS_WITH_PUNCT.test(String(text || "").trim());
// Thiếu dấu câu cuối câu: trừ 0.25 điểm (khách chốt) — câu "Đạt" còn 0.75.
const PUNCT_PENALTY = 0.25;
const pointsOf = (a) => (a && a.isCorrect ? 1 - (a.missingPunct ? PUNCT_PENALTY : 0) : 0);

/**
 * Đặt câu với từ / cấu trúc cho sẵn + hình — AI chấm (khoá HSK 3 trở đi).
 *
 * Mỗi câu gửi lên máy chủ chấm riêng (POST /lesson-attempts/grade-sentence);
 * máy chủ tự lấy từ cho sẵn, hình, câu mẫu trong bài học. "Đạt" mới tính đúng (1 điểm; thiếu dấu
 * câu cuối câu còn 0.75 — máy kiểm tra, không nhờ AI).
 * AI lỗi / hết lượt trong ngày: học viên chấm lại sau, hoặc bỏ qua để xem câu
 * mẫu (câu đó tính chưa đúng).
 *
 * `aiContext` = { lessonId, videoIndex } do trang học truyền xuống.
 */
export default function MakeSentence({ questions, onFinish, saved, onProgress, aiContext }) {
  const items = Array.isArray(questions) ? questions : [];
  const restored = Array.isArray(saved?.answers) && saved.answers.length === items.length ? saved.answers : null;

  // answers[i] = null | { value, verdict, comment, corrected, isCorrect, skipped }
  const [answers, setAnswers] = useState(() => restored || Array(items.length).fill(null));
  const [current, setCurrent] = useState(() => {
    const i = (restored || []).findIndex((a) => a === null);
    return i === -1 ? 0 : i;
  });
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(() => Boolean(restored && saved?.submitted));

  // Chuyển câu: ô viết hiện lại câu đã viết của câu đó (chưa làm -> trống).
  const goTo = (i) => {
    setCurrent(i);
    setValue(answers[i]?.value || "");
    setError("");
  };

  const describe = (list) =>
    items.map((q, i) => {
      const a = list[i];
      const v = a && VERDICT[a.verdict];
      const punct = a && !a.skipped && a.missingPunct ? `Thiếu dấu câu cuối câu (。)${a.isCorrect ? ` — trừ ${PUNCT_PENALTY} điểm` : ""}.` : "";
      return {
        correct: Boolean(a && a.isCorrect),
        points: pointsOf(a),
        type: "Đặt câu",
        question: `Đặt câu với: ${q.word}`,
        pinyin: "",
        yourAnswer: a?.value || "(chưa trả lời)",
        yourPinyin: "",
        correctAnswer: q.sample || "",
        correctPinyin: q.samplePinyin || "",
        correction: a && !a.isCorrect && a.corrected && a.corrected !== a.value ? a.corrected : "",
        correctionPinyin: "",
        note: v ? `AI chấm: ${v.label}${a.comment ? ` — ${a.comment}` : ""}${punct ? ` ${punct}` : ""}` : a?.skipped ? "Chưa được AI chấm." : "",
      };
    });

  useEffect(() => {
    onProgress?.({ answers, submitted, detail: describe(answers).filter((_, i) => answers[i] !== null) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers, submitted]);

  if (items.length === 0) return null;

  const q = items[current];
  const answer = answers[current];
  const checked = answer !== null;
  const allAnswered = answers.every((a) => a !== null);
  const correctCount = answers.reduce((sum, a) => sum + pointsOf(a), 0);
  const v = answer && VERDICT[answer.verdict];

  const record = (entry) => {
    const next = [...answers];
    next[current] = entry;
    setAnswers(next);
  };

  const grade = async () => {
    const text = value.trim();
    if (!text || busy) return;
    setBusy(true);
    setError("");
    try {
      const r = await api.post("/lesson-attempts/grade-sentence", {
        lessonId: aiContext?.lessonId,
        videoIndex: aiContext?.videoIndex,
        index: current,
        answer: text,
      });
      record({ value: text, verdict: r.verdict, comment: r.comment, corrected: r.corrected, isCorrect: r.verdict === "dat", missingPunct: missingEndPunct(text), skipped: false });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const skip = () => record({ value: value.trim(), verdict: "", comment: "", corrected: "", isCorrect: false, skipped: true });

  const next = () => {
    const nextUnanswered = answers.findIndex((a, i) => i > current && a === null);
    if (nextUnanswered !== -1) goTo(nextUnanswered);
    else if (current < items.length - 1) goTo(current + 1);
  };

  const finishSection = () => {
    setSubmitted(true);
    onFinish(correctCount, describe(answers));
  };

  return (
    <div>
      <QuestionDots count={items.length} current={current} results={answers} onGo={goTo} />

      <p className="text-xs text-gray-500 mb-2">
        Câu {current + 1}/{items.length}
      </p>

      <div className="rounded-lg border border-gray-200 overflow-hidden mb-3">
        {q.image && (
          <img src={resolveUploadUrl(q.image)} alt={q.word} loading="lazy" className="w-full max-h-72 object-contain bg-gray-50" />
        )}
        <p className="px-3 py-2 text-sm text-gray-600">
          Đặt câu với: <span className="text-xl font-semibold text-gray-900 align-middle ml-1">{q.word}</span>
        </p>
      </div>

      <textarea
        value={value}
        disabled={checked || busy}
        onChange={(e) => setValue(e.target.value)}
        rows={2}
        lang="zh"
        maxLength={300}
        placeholder="Viết câu bằng chữ Hán…"
        className="w-full border border-gray-300 rounded-lg px-3 py-2 mb-3 text-base disabled:bg-gray-100"
      />

      {error && !checked && (
        <div className="rounded-lg p-3 mb-3 text-sm bg-amber-50 text-amber-900">
          {error}
          <button type="button" onClick={skip} className="block mt-1 underline font-medium">
            Bỏ qua, xem câu mẫu
          </button>
        </div>
      )}

      {checked && (
        <div className="rounded-lg p-3 mb-3 text-sm bg-gray-50 space-y-1.5">
          {v ? (
            <p>
              <span className={"text-xs font-medium px-2 py-0.5 rounded-full " + v.cls}>{v.label}</span>
              {answer.comment && <span className="ml-2 text-gray-700">{answer.comment}</span>}
            </p>
          ) : (
            <p className="text-gray-500">Câu này chưa được AI chấm — bạn so với câu mẫu nhé.</p>
          )}
          {v && answer.missingPunct && (
            <p className="text-red-700">
              Thiếu dấu câu cuối câu (。){answer.isCorrect ? ` — trừ ${PUNCT_PENALTY} điểm` : ""}.
            </p>
          )}
          {answer.corrected && answer.corrected !== answer.value && (!answer.isCorrect || answer.missingPunct) && (
            <p className="text-green-800">
              <span className="text-xs text-gray-500 mr-1">Gợi ý sửa:</span>
              {answer.corrected}
            </p>
          )}
          {q.sample && (
            <div className="pt-1.5 border-t border-gray-200">
              <p className="text-xs text-gray-500">Câu mẫu:</p>
              <p className="text-gray-900">{q.sample}</p>
              {q.samplePinyin && <p data-py className="text-xs text-gray-500">{q.samplePinyin}</p>}
              {q.sampleVi && <p className="text-xs text-gray-500">{q.sampleVi}</p>}
            </div>
          )}
        </div>
      )}

      {!checked && (
        <button
          onClick={grade}
          disabled={value.trim() === "" || busy}
          className="w-full py-2 rounded-lg font-medium bg-primary hover:bg-primary-dark text-gray-900 disabled:opacity-40"
        >
          {busy ? "AI đang chấm…" : error ? "Chấm lại" : "Chấm bài"}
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
