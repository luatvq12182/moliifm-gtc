// Tiện ích chung cho dạng bài có chỗ trống "____" (Điền từ, Viết chữ Hán theo
// phiên âm) — khoá HSK 3 trở đi.

export const BLANK_RE = /_{2,}/;

/** Số chỗ trống trong câu. */
export const blankCount = (sentence) => String(sentence || "").split(BLANK_RE).length - 1;

/**
 * So đáp án: bỏ khoảng trắng, đổi chữ toàn khổ (NFKC), không phân biệt hoa
 * thường, bỏ dấu câu cuối. Đáp án ghi "有的/有些" = nhận một trong hai.
 */
const norm = (s) =>
  String(s ?? "")
    .normalize("NFKC")
    .replace(/\s+/g, "")
    .replace(/[。.，,！!？?；;：:、]+$/u, "")
    .toLowerCase();

export const isRight = (given, expected) =>
  norm(given) !== "" &&
  String(expected ?? "")
    .split("/")
    .map(norm)
    .filter(Boolean)
    .includes(norm(given));

/** Đáp án hiển thị: lấy cách viết đầu tiên của "有的/有些". */
export const firstAnswer = (expected) => String(expected ?? "").split("/")[0];

/** Câu đã điền: thay lần lượt từng chỗ trống bằng `values[i]` (thiếu -> giữ "____"). */
export function fillSentence(sentence, values) {
  const parts = String(sentence || "").split(BLANK_RE);
  return parts.map((p, i) => (i < parts.length - 1 ? p + (values?.[i] || "____") : p)).join("");
}

/** Dựng câu có chỗ trống: `render(i)` trả về phần tử đặt vào chỗ trống thứ i. */
export function BlankSentence({ sentence, render }) {
  const parts = String(sentence || "").split(BLANK_RE);
  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>
          {p}
          {i < parts.length - 1 && render(i)}
        </span>
      ))}
    </>
  );
}

/** Dải số câu — bấm để nhảy tới câu bất kỳ (giống các dạng bài cũ). */
export function QuestionDots({ count, current, results, onGo }) {
  return (
    <div className="flex flex-wrap gap-1.5 mb-3">
      {Array.from({ length: count }, (_, i) => {
        const a = results[i];
        return (
          <button
            key={i}
            type="button"
            onClick={() => onGo(i)}
            className={
              "w-7 h-7 rounded-full text-xs font-medium flex items-center justify-center border " +
              (i === current
                ? "border-primary-dark bg-primary/30"
                : a == null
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
  );
}
