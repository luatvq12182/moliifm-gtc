import { useEffect, useState } from "react";

export default function TrueFalse({ questions, onFinish, saved, onProgress }) {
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
  );
  // Mở lại thì đứng ở câu đầu tiên chưa làm.
  const [current, setCurrent] = useState(() => {
    const i = (restored || []).findIndex((a) => a === null);
    return i === -1 ? 0 : i;
  });
  const [submitted, setSubmitted] = useState(() => Boolean(restored && saved?.submitted));

  // Mô tả từng câu cho LỊCH SỬ HỌC: đúng/sai, học viên chọn gì, đáp án.
  // Dùng chung cho lúc nộp phần này và cho tiến độ đang dở (chỉ câu đã làm).
  const describe = (list) => {
    return questions
      .map((qq, i) => {
        const a = list[i];
        const correct = Boolean(a && a.value === qq.correct);
        return {
          correct,
          type: "Đúng / Sai",
          question: qq.statement,
          pinyin: qq.pinyin,
          yourAnswer: a ? (a.value ? "Đúng" : "Sai") : "(chưa trả lời)",
          correctAnswer: qq.correct ? "Đúng" : "Sai",
          // Câu sửa (nếu có) — chỉ ý nghĩa khi nhận định là Sai. Đính kèm để
          // màn "Các câu làm sai" hiển thị cho học viên.
          correction: qq.correction || "",
          correctionPinyin: qq.correctionPinyin || "",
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


  const q = items[current];
  const answer = answers[current];
  const allAnswered = answers.every((a) => a !== null);
  const correctCount = answers.filter(
    (a, i) => a && a.value === items[i].correct,
  ).length;

  const choose = (value) => {
    if (answer !== null) return;
    const next = [...answers];
    next[current] = { value };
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

  return (
    <div>
      <div className="flex flex-wrap gap-1.5 mb-3">
        {items.map((_, i) => {
          const a = answers[i];
          const isCorrect = a && a.value === items[i].correct;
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
                    : isCorrect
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
      <p className="font-medium mb-1">{q.statement}</p>
      <p data-py className="text-xs text-gray-500 mb-3">{q.pinyin}</p>

      <div className="flex gap-3 mb-3">
        {[true, false].map((value) => {
          const label = value ? "Đúng" : "Sai";
          let style = "border-gray-300 hover:bg-gray-50";
          if (answer !== null) {
            if (value === q.correct) style = "border-green-500 bg-green-50";
            else if (value === answer.value) style = "border-red-400 bg-red-50";
          }
          return (
            <button
              key={label}
              onClick={() => choose(value)}
              disabled={answer !== null}
              className={"flex-1 py-2 rounded-lg border font-medium " + style}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Sau khi trả lời, nếu nhận định là Sai và có câu sửa thì hiện luôn
          để học viên học được ngay tại câu, không phải đợi tới màn tổng kết. */}
      {answer !== null && q.correct === false && q.correction && (
        <div className="rounded-lg bg-green-50 border border-green-200 p-2.5 mb-3">
          <p className="text-[11px] text-green-600 mb-0.5">Sửa:</p>
          <p className="text-sm text-green-800">{q.correction}</p>
          {q.correctionPinyin && (
            <p data-py className="text-xs text-green-600 mt-0.5">
              {q.correctionPinyin}
            </p>
          )}
        </div>
      )}

      {answer !== null && !allAnswered && (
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
