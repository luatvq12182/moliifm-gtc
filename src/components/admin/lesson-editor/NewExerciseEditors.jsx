import { useState } from "react";
import { useUploadImage } from "../../../hooks/useImageUpload.js";
import { resolveUploadUrl } from "../../../lib/mediaUrl.js";

// Soạn 3 dạng bài mới của khoá HSK 3 trở đi (file docx "Bài tập luyện tập"):
// Điền từ, Viết chữ Hán theo phiên âm, Đặt câu + hình (AI chấm).

const BLANK_RE = /_{2,}/;
const blankCount = (s) => String(s || "").split(BLANK_RE).length - 1;
const field = "w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm";

export const NEW_FILL_BLANK = () => ({ sentence: "", options: [], answers: [], pinyin: "" });
export const NEW_PINYIN_WRITE = () => ({ sentence: "", blankPinyin: [], answers: [], pinyin: "" });
export const NEW_MAKE_SENTENCE = () => ({ word: "", image: "", sample: "", samplePinyin: "", sampleVi: "" });

/**
 * Ô nhập danh sách từ (cách nhau bằng dấu phẩy). Giữ nguyên chữ đang gõ —
 * nếu dựng lại từ mảng sau mỗi phím thì dấu phẩy vừa gõ biến mất.
 */
function WordListInput({ value, onChange, placeholder }) {
  const [text, setText] = useState(() => (value || []).join(", "));
  return (
    <input
      type="text"
      value={text}
      placeholder={placeholder}
      onChange={(e) => {
        setText(e.target.value);
        onChange(
          e.target.value
            .split(/[,，、]/)
            .map((w) => w.trim())
            .filter(Boolean),
        );
      }}
      className={field}
    />
  );
}

/** Ô đáp án theo từng chỗ trống của câu. */
function PerBlank({ count, values, onChange, placeholder, label }) {
  if (count === 0) return <p className="text-[11px] text-amber-600">Câu chưa có chỗ trống — gõ ____ (từ 2 dấu gạch dưới) vào chỗ cần điền.</p>;
  return (
    <div>
      <p className="text-[11px] text-gray-400 mb-1">{label}</p>
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: count }, (_, i) => (
          <input
            key={i}
            type="text"
            value={values?.[i] || ""}
            placeholder={`${placeholder} ${i + 1}`}
            onChange={(e) => {
              const next = Array.from({ length: count }, (_, j) => values?.[j] || "");
              next[i] = e.target.value;
              onChange(next);
            }}
            className="w-36 border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm"
          />
        ))}
      </div>
    </div>
  );
}

export function FillBlankEditor({ item, update }) {
  const n = blankCount(item.sentence);
  return (
    <div className="space-y-2">
      <input
        type="text"
        value={item.sentence}
        onChange={(e) => update({ sentence: e.target.value })}
        placeholder="Câu có chỗ trống * — vd. 周末陈德和丽丽____去喝咖啡，看电影。"
        className={field}
      />
      <WordListInput
        value={item.options}
        onChange={(options) => update({ options })}
        placeholder="Các từ cho sẵn, cách nhau bằng dấu phẩy — vd. 好, 打算, 一点儿也不"
      />
      <PerBlank
        count={n}
        values={item.answers}
        onChange={(answers) => update({ answers })}
        placeholder="Đáp án chỗ"
        label="Đáp án theo thứ tự chỗ trống (nhiều cách đúng thì ghi 有的/有些):"
      />
      <input
        type="text"
        value={item.pinyin}
        onChange={(e) => update({ pinyin: e.target.value })}
        placeholder="Pinyin cả câu đã điền — hiện sau khi học viên kiểm tra"
        className={field}
      />
    </div>
  );
}

export function PinyinWriteEditor({ item, update }) {
  const n = blankCount(item.sentence);
  return (
    <div className="space-y-2">
      <input
        type="text"
        value={item.sentence}
        onChange={(e) => update({ sentence: e.target.value })}
        placeholder="Câu có chỗ trống * — vd. 你让妈妈多____一些东西。"
        className={field}
      />
      <PerBlank
        count={n}
        values={item.blankPinyin}
        onChange={(blankPinyin) => update({ blankPinyin })}
        placeholder="Pinyin chỗ"
        label="Pinyin hiện trên từng chỗ trống:"
      />
      <PerBlank
        count={n}
        values={item.answers}
        onChange={(answers) => update({ answers })}
        placeholder="Chữ Hán chỗ"
        label="Chữ Hán đúng của từng chỗ trống:"
      />
      <input
        type="text"
        value={item.pinyin}
        onChange={(e) => update({ pinyin: e.target.value })}
        placeholder="Pinyin cả câu — hiện sau khi học viên kiểm tra"
        className={field}
      />
    </div>
  );
}

export function MakeSentenceEditor({ item, update }) {
  const upload = useUploadImage();
  const [err, setErr] = useState("");
  const pick = async (file) => {
    if (!file) return;
    setErr("");
    try {
      const res = await upload.mutateAsync(file);
      update({ image: res.url });
    } catch (e) {
      setErr(e.message);
    }
  };
  return (
    <div className="grid sm:grid-cols-[160px_1fr] gap-3">
      <div>
        <div className="w-full aspect-video rounded-lg border border-gray-200 bg-white overflow-hidden flex items-center justify-center">
          {item.image ? (
            <img src={resolveUploadUrl(item.image)} alt="" className="w-full h-full object-cover" />
          ) : (
            <span className="text-[11px] text-gray-400">Chưa có hình</span>
          )}
        </div>
        <label className="mt-1.5 inline-block text-xs border border-gray-300 rounded-lg px-2.5 py-1 bg-white hover:bg-gray-50 cursor-pointer">
          {upload.isPending ? "Đang tải lên..." : item.image ? "Đổi hình" : "Chọn hình"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {item.image && (
          <button type="button" onClick={() => update({ image: "" })} className="ml-2 text-xs text-red-600">
            Bỏ hình
          </button>
        )}
        {err && <p className="text-xs text-red-600 mt-1">{err}</p>}
      </div>
      <div className="space-y-2">
        <input
          type="text"
          value={item.word}
          onChange={(e) => update({ word: e.target.value })}
          placeholder="Từ / cấu trúc cần đặt câu * — vd. 一直"
          className={field}
        />
        <p className="text-[11px] text-gray-400">Câu mẫu — AI tham khảo khi chấm, học viên thấy sau khi chấm:</p>
        <input type="text" value={item.sample} onChange={(e) => update({ sample: e.target.value })} placeholder="Câu mẫu (chữ Hán)" className={field} />
        <input type="text" value={item.samplePinyin} onChange={(e) => update({ samplePinyin: e.target.value })} placeholder="Pinyin câu mẫu" className={field} />
        <input type="text" value={item.sampleVi} onChange={(e) => update({ sampleVi: e.target.value })} placeholder="Nghĩa tiếng Việt" className={field} />
      </div>
    </div>
  );
}
