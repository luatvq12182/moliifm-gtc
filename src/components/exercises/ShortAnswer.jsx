import { useState, useEffect } from "react";
import { pinyin } from "pinyin-pro";

function normalize(s) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[，。！？、\s]/g, "")
    .toLowerCase();
}

// Sinh phiên âm cho đáp án tham khảo (nếu có chữ Hán). Đáp án vốn đã là pinyin
// thì không có chữ Hán -> trả rỗng, không hiển thị dòng thừa. Có cache để không
// tính lại mỗi lần render.
const hasHanzi = (text) => /[\u4e00-\u9fff]/.test(text || "");
const pinyinCache = new Map();
function toPinyin(text) {
  if (!text || !hasHanzi(text)) return "";
  if (pinyinCache.has(text)) return pinyinCache.get(text);
  let result = "";
  try {
    result = pinyin(text, { nonZh: "consecutive" });
  } catch (e) {
    result = "";
  }
  pinyinCache.set(text, result);
  return result;
}

export default function ShortAnswer({ questions, onFinish, saved, onProgress }) {
  // Phòng khi thiếu dữ liệu / không phải mảng.
  const items = Array.isArray(questions) ? questions : [];

  // Câu đã làm từ lần học trước (lưu ở máy chủ). Chỉ dùng khi số câu còn khớp:
  // giảng viên sửa bài sau đó thì đáp án cũ không còn ứng với câu nào nữa.
  const restored =
    Array.isArray(saved?.answers) && saved.answers.length === items.length
      ? saved.answers
      : null;

  const [answers, setAnswers] = useState(
    () => restored || Array(items.length).fill(null),
  ); // {value, isCorrect}
  // Mở lại thì đứng ở câu đầu tiên chưa làm.
  const [current, setCurrent] = useState(() => {
    const i = (restored || []).findIndex((a) => a === null);
    return i === -1 ? 0 : i;
  });
  const [value, setValue] = useState("");
  const [submitted, setSubmitted] = useState(() => Boolean(restored && saved?.submitted));

  const q = items[current];
  const answer = answers[current];
  const checked = answer !== null;
  const allAnswered = answers.every((a) => a !== null);
  const correctCount = answers.filter((a) => a && a.isCorrect).length;

  useEffect(() => {
    setValue(answer ? answer.value : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);

  // Mô tả từng câu cho LỊCH SỬ HỌC: đúng/sai, học viên chọn gì, đáp án.
  // Dùng chung cho lúc nộp phần này và cho tiến độ đang dở (chỉ câu đã làm).
  const describe = (list) => {
    return questions
      .map((qq, i) => {
        const a = list[i];
        const correct = Boolean(a && a.isCorrect);
        const correctAnswer = qq.acceptedAnswers[0];
        return {
          correct,
          type: "Trả lời câu hỏi",
          question: qq.question,
          pinyin: qq.pinyin,
          yourAnswer: a && a.value ? a.value : "(chưa trả lời)",
          yourPinyin: "", // học viên tự gõ, không có pinyin
          correctAnswer,
          correctPinyin: toPinyin(correctAnswer), // tự sinh phiên âm cho đáp án
        };
      });
  };

  // Báo trạng thái lên trên mỗi khi học viên trả lời / nộp phần này, để trang
  // học lưu tiến độ — làm đến đâu lưu đến đó.
  useEffect(() => {
    onProgress?.({
      answers,
      submitted,
      detail: describe(answers).filter((_, i) => answers[i] !== null),
    });
    // onProgress/describe đổi danh tính mỗi lần render; chỉ cần báo khi bài làm đổi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers, submitted]);

  // Chốt chặn: dạng bài không có câu hỏi nào thì KHÔNG dựng gì cả.
  // ExerciseSection đã lọc trước nên bình thường không rơi vào đây, nhưng
  // component này có thể được dùng lại ở chỗ khác — và chính lỗi cũ là đọc
  // questions[0] của mảng rỗng rồi làm trắng cả trang.
  // Đặt SAU toàn bộ hook để không phá thứ tự hook của React.
  if (items.length === 0) return null;


  const check = () => {
    const isCorrect = q.acceptedAnswers.some(
      (a) => normalize(a) === normalize(value),
    );
    const next = [...answers];
    next[current] = { value, isCorrect };
    setAnswers(next);
  };

  const goTo = (index) => setCurrent(index);

  const next = () => {
    const nextUnanswered = answers.findIndex(
      (a, i) => i > current && a === null,
    );
    if (nextUnanswered !== -1) setCurrent(nextUnanswered);
    else if (current < items.length - 1) setCurrent(current + 1);
  };

  const finishSection = () => {
    setSubmitted(true);
    // Trả về MỌI câu kèm cờ `correct`, không chỉ câu sai.
    //
    // Lịch sử học cần hiện lại trọn bài — học viên mở ra chỉ thấy mấy câu sai
    // thì không biết mình đã làm những gì. Thẻ kết quả ngay sau khi làm bài
    // vẫn chỉ lọc ra câu sai (xem ExerciseSection).
    const all = describe(answers);
    onFinish(correctCount, all);
  };

  // Phiên âm đáp án tham khảo của câu hiện tại (nếu là chữ Hán).
  const refAnswer = q.acceptedAnswers[0];
  const refPinyin = toPinyin(refAnswer);

  return (
    <div>
      <div className="flex flex-wrap gap-1.5 mb-3">
        {items.map((_, i) => {
          const a = answers[i];
          return (
            <button
              key={i}
              onClick={() => goTo(i)}
              className={
                "w-7 h-7 rounded-full text-xs font-medium flex items-center justify-center border " +
                (i === current
                  ? "border-primary-dark bg-primary/30"
                  : a === null
                    ? "border-gray-300 text-gray-400"
                    : a.isCorrect
                      ? "border-green-400 bg-green-100 text-green-700"
                      : "border-red-300 bg-red-100 text-red-600")
              }
            >
              {i + 1}
            </button>
          );
        })}
      </div>

      <p className="text-xs text-gray-500 mb-2">
        Câu {current + 1}/{items.length}
      </p>
      <p className="font-medium mb-1">{q.question}</p>
      <p data-py className="text-xs text-gray-500 mb-3">{q.pinyin}</p>

      <input
        type="text"
        value={value}
        disabled={checked}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Nhập câu trả lời bằng chữ Hán hoặc pinyin"
        className="w-full border border-gray-300 rounded-lg px-3 py-2 mb-3 disabled:bg-gray-100"
      />

      {checked && (
        <div
          className={
            "rounded-lg p-3 mb-3 text-sm " +
            (answer.isCorrect
              ? "bg-green-50 text-green-700"
              : "bg-red-50 text-red-700")
          }
        >
          {answer.isCorrect ? (
            "Chính xác!"
          ) : (
            <>
              <span className="block mb-2">Chưa đúng - đáp án tham khảo:</span>
              <span className="block">{refAnswer}</span>
              {refPinyin && (
                <span data-py className="text-xs text-red-400 mt-0.5">
                  {refPinyin}
                </span>
              )}
            </>
          )}
        </div>
      )}

      {!checked && (
        <button
          onClick={check}
          disabled={value.trim() === ""}
          className="w-full py-2 rounded-lg font-medium bg-primary hover:bg-primary-dark text-gray-900 disabled:opacity-40"
        >
          Kiểm tra
        </button>
      )}

      {checked && !allAnswered && (
        <button
          onClick={next}
          className="w-full py-2 rounded-lg font-medium bg-primary hover:bg-primary-dark text-gray-900"
        >
          Câu tiếp theo
        </button>
      )}

      {allAnswered && !submitted && (
        <button
          onClick={finishSection}
          className="w-full py-2 rounded-lg font-medium bg-primary hover:bg-primary-dark text-gray-900"
        >
          Hoàn thành phần này
        </button>
      )}

      {submitted && (
        <p className="text-xs text-gray-400 text-center mt-2">
          Đã hoàn thành {items.length}/{items.length} câu — bấm vào số
          câu bên trên để xem lại.
        </p>
      )}
    </div>
  );
}
