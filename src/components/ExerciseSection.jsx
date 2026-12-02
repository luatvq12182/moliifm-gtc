import { useEffect, useMemo, useState } from "react";
import MultipleChoice from "./exercises/MultipleChoice.jsx";
import TrueFalse from "./exercises/TrueFalse.jsx";
import SentenceOrder from "./exercises/SentenceOrder.jsx";
import ShortAnswer from "./exercises/ShortAnswer.jsx";
import FillBlank from "./exercises/FillBlank.jsx";
import PinyinWrite from "./exercises/PinyinWrite.jsx";
import MakeSentence from "./exercises/MakeSentence.jsx";
import ExerciseResultCard from "./ExerciseResultCard.jsx";

// Các dạng bài tập ĐÃ BIẾT, theo thứ tự hiển thị.
//
// Thêm dạng mới về sau: khai báo ở đây và thêm component tương ứng vào
// COMPONENTS bên dưới. Không phải sửa gì khác — phần còn lại tự suy ra từ
// dữ liệu thật của bài học.
const TABS = [
  { key: "multipleChoice", label: "Chọn đáp án đúng" },
  { key: "trueFalse", label: "Đúng / Sai" },
  { key: "sentenceOrder", label: "Sắp xếp câu" },
  { key: "shortAnswer", label: "Trả lời câu hỏi" },
  // Khoá HSK 3 trở đi (file docx "Bài tập luyện tập").
  { key: "fillBlank", label: "Điền từ" },
  { key: "pinyinWrite", label: "Viết chữ Hán" },
  { key: "makeSentence", label: "Đặt câu (AI chấm)" },
];

const COMPONENTS = {
  multipleChoice: MultipleChoice,
  trueFalse: TrueFalse,
  sentenceOrder: SentenceOrder,
  shortAnswer: ShortAnswer,
  fillBlank: FillBlank,
  pinyinWrite: PinyinWrite,
  makeSentence: MakeSentence,
};

// `aiContext` = { lessonId, videoIndex } — dạng "Đặt câu" cần để máy chủ biết
// chấm câu nào của bài nào.
export default function ExerciseSection({ exercises, onComplete, saved, onProgress, aiContext }) {
  // `saved` = trạng thái lưu từ lần học trước (xem onProgress bên dưới).
  const [activeTab, setActiveTab] = useState(() => saved?.activeTab ?? null);
  const [results, setResults] = useState(() => saved?.results || {});
  // MỌI câu đã làm của từng dạng, kèm cờ đúng/sai. Thẻ kết quả ngay sau
  // khi làm bài chỉ lọc ra câu sai; lịch sử học thì cần trọn bộ.
  const [answersByTab, setAnswersByTab] = useState(() => saved?.answersByTab || {});
  // Bài làm dở của từng dạng, do chính component dạng bài báo lên.
  const [tabs, setTabs] = useState(() => saved?.tabs || {});

  // CHỈ giữ dạng bài THỰC SỰ CÓ câu hỏi.
  //
  // Trước đây code mặc định bài nào cũng đủ cả 4 dạng và dựng cả 4 component.
  // Nhưng schema để mặc định mảng RỖNG cho từng dạng, nên giảng viên bỏ qua một
  // dạng là component đó nhận `questions = []`, rồi `questions[0]` thành
  // undefined và nổ ngay ở dòng đọc `q.acceptedAnswers` — trắng nguyên trang.
  //
  // Nặng hơn vì cả 4 component LUÔN nằm trong DOM (cố ý, để giữ tiến trình làm
  // bài khi chuyển tab), nên một dạng rỗng đủ làm sập cả bài học dù học viên
  // chưa hề mở tới tab đó.
  const availableTabs = useMemo(
    () =>
      TABS.filter(
        (t) =>
          Array.isArray(exercises?.[t.key]) && exercises[t.key].length > 0,
      ),
    [exercises],
  );

  // Tab đang mở phải luôn nằm trong số dạng có thật. Suy ra thay vì đồng bộ
  // bằng useEffect — không có khoảnh khắc nào trỏ vào tab không tồn tại.
  const effectiveTab =
    availableTabs.find((t) => t.key === activeTab)?.key ??
    availableTabs[0]?.key ??
    null;

  const totalQuestions = availableTabs.reduce(
    (sum, t) => sum + exercises[t.key].length,
    0,
  );
  const totalCorrect = Object.values(results).reduce((sum, r) => sum + r, 0);
  const allDone =
    availableTabs.length > 0 &&
    availableTabs.every((t) => results[t.key] !== undefined);

  // Báo lên trang học mỗi khi bài làm đổi — làm đến đâu lưu đến đó.
  //   state   -> đủ để dựng lại đúng chỗ cũ khi học viên quay lại.
  //   summary -> các câu ĐÃ LÀM (cả dạng đã nộp lẫn dạng đang dở), để lịch sử
  //              học hiện được cả bài đang học dở.
  useEffect(() => {
    if (!onProgress) return;
    let correct = 0;
    const answered = [];
    for (const t of availableTabs) {
      if (results[t.key] !== undefined) {
        correct += results[t.key];
        answered.push(...(answersByTab[t.key] || []));
      } else {
        const detail = tabs[t.key]?.detail || [];
        correct += detail.filter((a) => a.correct).length;
        answered.push(...detail);
      }
    }
    // Bỏ `detail` khỏi phần lưu để dựng lại: nó suy ra được từ `answers`.
    const slimTabs = Object.fromEntries(
      Object.entries(tabs).map(([k, v]) => [k, { answers: v.answers, submitted: v.submitted }]),
    );
    onProgress({
      state: { activeTab, results, answersByTab, tabs: slimTabs },
      summary: { correct, total: answered.length, answers: answered },
    });
    // onProgress đổi danh tính mỗi lần render; chỉ cần báo khi bài làm đổi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, results, answersByTab, tabs, availableTabs]);

  const finishTab = (key, correctCount, answers) => {
    setResults((r) => ({ ...r, [key]: correctCount }));
    setAnswersByTab((a) => ({ ...a, [key]: answers || [] }));
    const nextTab = availableTabs.find(
      (t) => t.key !== key && results[t.key] === undefined,
    );
    if (nextTab) setActiveTab(nextTab.key);
  };

  // Bài học không có dạng bài tập nào ta dựng được — hoặc giảng viên bỏ hết,
  // hoặc khoá mới dùng dạng câu hỏi chưa hỗ trợ. Không được để học viên kẹt ở
  // đây: cho đi tiếp với 0/0 câu (màn hình kết quả sẽ hiện "--", không phải 0
  // điểm oan).
  if (availableTabs.length === 0) {
    return (
      <div>
        <p className="text-sm text-gray-500 mb-4">
          Bài học này chưa có bài tập luyện tập. Bạn có thể chuyển sang phần
          tiếp theo.
        </p>
        <button
          onClick={() => onComplete({ correct: 0, total: 0, answers: [] })}
          className="w-full py-2.5 rounded-lg font-medium bg-primary hover:bg-primary-dark text-gray-900"
        >
          Tiếp tục
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        {availableTabs.map((t) => {
          const done = results[t.key] !== undefined;
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={
                "px-3 py-1.5 text-xs rounded-md border " +
                (effectiveTab === t.key
                  ? "bg-primary border-primary-dark font-medium"
                  : done
                    ? "border-green-400 bg-green-50 text-green-700"
                    : "border-gray-300 hover:bg-gray-50")
              }
            >
              {done ? "✓ " : ""}
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Mọi dạng bài đều nằm trong DOM, chỉ ẩn/hiện bằng CSS — nhờ vậy mỗi
          dạng tự giữ nguyên tiến trình làm bài (câu đã trả lời, đúng/sai) khi
          học viên chuyển qua tab khác rồi quay lại. */}
      {availableTabs.map((t) => {
        const Component = COMPONENTS[t.key];
        return (
          <div key={t.key} className={effectiveTab === t.key ? "" : "hidden"}>
            <Component
              questions={exercises[t.key]}
              onFinish={(c, w) => finishTab(t.key, c, w)}
              saved={saved?.tabs?.[t.key]}
              onProgress={(st) => setTabs((all) => ({ ...all, [t.key]: st }))}
              aiContext={aiContext}
            />
          </div>
        );
      })}

      {allDone && (
        <div className="mt-4 pt-4 border-t border-gray-200">
          <ExerciseResultCard
            correct={totalCorrect}
            total={totalQuestions}
            wrongAnswers={availableTabs
              .flatMap((t) => answersByTab[t.key] || [])
              .filter((a) => !a.correct)}
          />
          <button
            onClick={() =>
              onComplete({
                correct: totalCorrect,
                total: totalQuestions,
                // Gửi TRỌN BỘ câu đã làm — đúng lẫn sai — để lưu vào lịch sử.
                // Trước đây chỉ gửi câu sai, nên học viên mở lại lịch sử chỉ
                // thấy những chỗ mình làm hỏng, không thấy mình đã làm gì.
                answers: availableTabs.flatMap((t) => answersByTab[t.key] || []),
              })
            }
            className="w-full py-2.5 rounded-lg font-medium bg-primary hover:bg-primary-dark text-gray-900"
          >
            Tiếp tục
          </button>
        </div>
      )}
    </div>
  );
}
