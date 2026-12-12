import { useState, useEffect } from "react";

function normalize(s) {
  return String(s || "").replace(/[，。！？、；：,.!?;:\s]/g, "");
}

// Các cách sắp xếp khác cũng đúng (ngoài câu đúng chính).
function altsOf(q) {
  return (Array.isArray(q?.altSentences) ? q.altSentences : [])
    .map((s) => String(s || "").trim())
    .filter(Boolean);
}

// Ghép pinyin của các từ theo ĐÚNG THỨ TỰ câu đúng (không theo thứ tự mảng
// words vốn đã bị xáo trộn). Quét câu đúng, khớp từng từ (ưu tiên cụm dài như
// 小林 trước 小) để lấy pinyin đã có sẵn trong data — không cần thư viện ngoài.
function buildOrderedPinyin(sentence, words) {
  if (!sentence || !Array.isArray(words)) return "";
  const clean = sentence.replace(/[，。！？、\s]/g, "");
  const sorted = [...words].sort(
    (a, b) => (b.hanzi || "").length - (a.hanzi || "").length,
  );
  const parts = [];
  let i = 0;
  while (i < clean.length) {
    let matched = null;
    for (const w of sorted) {
      if (w.hanzi && clean.startsWith(w.hanzi, i)) {
        matched = w;
        break;
      }
    }
    if (matched) {
      if (matched.pinyin) parts.push(matched.pinyin);
      i += matched.hanzi.length;
    } else {
      i += 1; // ký tự không khớp từ nào (dấu câu sót...) -> bỏ qua
    }
  }
  return parts.join(" ");
}

export default function SentenceOrder({ questions, onFinish, saved, onProgress }) {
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
  ); // {picked, isCorrect}
  // Mở lại thì đứng ở câu đầu tiên chưa làm.
  const [current, setCurrent] = useState(() => {
    const i = (restored || []).findIndex((a) => a === null);
    return i === -1 ? 0 : i;
  });
  const [picked, setPicked] = useState([]);
  const [submitted, setSubmitted] = useState(() => Boolean(restored && saved?.submitted));

  const q = items[current];
  const answer = answers[current];
  const checked = answer !== null;

  // Lọc bỏ mọi chỉ số không hợp lệ với câu hiện tại (phòng khi picked còn
  // sót chỉ số của câu trước trong tích tắc trước khi useEffect kịp reset).
  const safePicked = picked.filter((i) => q.words[i] !== undefined);
  const allAnswered = answers.every((a) => a !== null);
  const correctCount = answers.filter((a) => a && a.isCorrect).length;

  // Đổi câu: nếu câu đó đã chấm rồi, hiện lại đúng thứ tự đã chọn; chưa thì rỗng
  useEffect(() => {
    setPicked(answer ? answer.picked : []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);

  // Mô tả từng câu cho LỊCH SỬ HỌC: đúng/sai, học viên chọn gì, đáp án.
  // Dùng chung cho lúc nộp phần này và cho tiến độ đang dở (chỉ câu đã làm).
  const describe = (list) => {
    return questions
      .map((qq, i) => {
        const a = list[i];
        const correct = Boolean(a && a.isCorrect);
        const built = a
          ? a.picked.map((idx) => qq.words[idx]?.hanzi).join("")
          : "(chưa trả lời)";
        const yourPinyin = a
          ? a.picked
              .map((idx) => qq.words[idx]?.pinyin)
              .filter(Boolean)
              .join(" ")
          : "";
        // Pinyin câu đúng: ghép theo THỨ TỰ câu đúng (không theo mảng words).
        const correctPinyin = buildOrderedPinyin(qq.correctSentence, qq.words);
        return {
          correct,
          type: "Sắp xếp câu",
          question: qq.words.map((w) => w.hanzi).join(" / "),
          questionWords: qq.words.map((w) => ({
            hanzi: w.hanzi,
            pinyin: w.pinyin || "",
          })),
          pinyin: "",
          yourAnswer: built,
          yourPinyin,
          correctAnswer: qq.correctSentence,
          correctPinyin,
          note: altsOf(qq).length ? `Cũng đúng: ${altsOf(qq).join(" / ")}` : "",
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


  const pick = (index) => {
    if (checked) return;
    setPicked((p) => [...p, index]);
  };

  const removeLast = () => {
    if (checked) return;
    setPicked((p) => p.slice(0, -1));
  };

  const check = () => {
    const built = picked.map((i) => q.words[i].hanzi).join("");
    const isCorrect = [q.correctSentence, ...altsOf(q)].some(
      (s) => normalize(built) === normalize(s),
    );
    const next = [...answers];
    next[current] = { picked, isCorrect };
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

  // Pinyin của câu đúng (đúng thứ tự) cho câu hiện tại — hiện khi đã chấm.
  const currentCorrectPinyin = buildOrderedPinyin(q.correctSentence, q.words);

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
        Câu {current + 1}/{items.length} — sắp xếp các từ thành câu đúng
      </p>

      <div className="min-h-[56px] border border-dashed border-gray-300 rounded-lg p-2 mb-3 flex flex-wrap gap-2">
        {safePicked.length === 0 && (
          <span className="text-xs text-gray-400">
            Chạm vào từ bên dưới để thêm
          </span>
        )}
        {safePicked.map((i, idx) => {
          const w = q.words[i];
          if (!w) return null;
          return (
            <span
              key={idx}
              className="px-3 py-1.5 rounded-md bg-primary/30 text-sm text-center leading-tight"
            >
              <span className="block">{w.hanzi}</span>
              {w.pinyin && (
                <span className="block text-[10px] text-gray-500">
                  {w.pinyin}
                </span>
              )}
            </span>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2 mb-3">
        {q.words.map((w, i) =>
          safePicked.includes(i) ? null : (
            <button
              key={i}
              onClick={() => pick(i)}
              disabled={checked}
              className="px-3 py-1.5 rounded-md border border-gray-300 hover:bg-gray-50 text-sm text-center leading-tight disabled:opacity-40"
            >
              <span className="block">{w.hanzi}</span>
              {w.pinyin && (
                <span className="block text-[10px] text-gray-400">
                  {w.pinyin}
                </span>
              )}
            </button>
          ),
        )}
      </div>

      {!checked && (
        <div className="flex gap-2 mb-3">
          <button
            onClick={removeLast}
            disabled={safePicked.length === 0}
            className="px-3 py-1 text-xs rounded-md border border-gray-300 disabled:opacity-40"
          >
            Xóa từ cuối
          </button>
        </div>
      )}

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
              <span className="block mb-2">
                Chưa đúng — câu đúng là:
              </span>
              <span className="block">
                {q.correctSentence}
              </span>
              {currentCorrectPinyin && (
                <span className="block text-xs text-red-400 mt-0.5">
                  {currentCorrectPinyin}
                </span>
              )}
              {altsOf(q).length > 0 && (
                <>
                  <span className="block mt-2 mb-1">Cũng đúng:</span>
                  {altsOf(q).map((s, i) => (
                    <span key={i} className="block mb-1">
                      <span className="block">{s}</span>
                      <span className="block text-xs text-red-400 mt-0.5">
                        {buildOrderedPinyin(s, q.words)}
                      </span>
                    </span>
                  ))}
                </>
              )}
            </>
          )}
        </div>
      )}

      {!checked && (
        <button
          onClick={check}
          disabled={safePicked.length !== q.words.length}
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
