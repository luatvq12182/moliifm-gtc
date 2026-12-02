import BlankExercise from "./BlankExercise.jsx";

/** Điền từ thích hợp vào chỗ trống — chọn từ trong ô từ cho sẵn (HSK 3 trở đi). */
export default function FillBlank(props) {
  return <BlankExercise mode="choose" typeLabel="Điền từ vào chỗ trống" {...props} />;
}
