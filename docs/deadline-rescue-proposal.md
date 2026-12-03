# Đề xuất tính năng "Giải cứu Hạn chót" (Deadline Rescue) cho ConstraintLens

> **Mục đích tài liệu:** Tổng hợp ý tưởng UI/UX và 2 phương án kỹ thuật liên quan đến CP-SAT / API để nhóm cùng trao đổi, thống nhất phạm vi trước khi triển khai.

---

## 1. Bối cảnh & Vấn đề hiện tại

- Hiện tại, khi lịch dự án vượt quá hạn chót mục tiêu (`days_late > 0`), giao diện hiển thị khối `DeadlineWarning` ([frontend/src/DeadlineWarning.tsx](../frontend/src/DeadlineWarning.tsx)) để báo tổng số ngày trễ và nút chung **"Điều chỉnh kế hoạch"** (chưa chỉ ra nên sửa công việc nào hoặc đổi người nào thì mới giảm được ngày trễ).
- Ở phía backend ([api.py](../api.py)), endpoint `/api/solve` đã có trường `rescue_suggestions`, nhưng logic What-If Counterfactual hiện **chỉ chạy khi `scheduling_mode == "legacy"`** (thử tăng WIP hoặc `team_capacity`). Giao diện React hiện nay lập lịch theo **thành viên (`scheduling_mode == "member"`)**, nên người dùng chưa nhận được gợi ý chỉnh sửa cụ thể khi trễ hạn.

---

## 2. Đề xuất trải nghiệm UI/UX

**Nguyên tắc cốt lõi:** *Đúng hạn thì ẩn hoàn toàn cho gọn — Chỉ xuất hiện thật nổi bật khi không thể xếp đúng hạn.*

1. **Điều kiện hiển thị:**
   - Khi `days_late === 0` hoặc chưa đặt hạn chót: giao diện hoàn toàn yên tĩnh, không thêm thẻ/banner mới.
   - Khi CP-SAT trả về lịch hợp lệ nhưng `days_late > 0` (hoặc không chấp nhận được lịch vì trễ hạn): nâng cấp `DeadlineWarning` thành **Thẻ "Giải cứu Hạn chót" nổi bật** (viền và nền nhấn sắc hổ phách/đỏ rõ ràng, có huy hiệu số ngày cần rút, ví dụ `Cần rút 2 ngày`).
2. **Nội dung bên trong Thẻ Giải cứu:**
   - **Tóm tắt nguyên nhân chính:** Ví dụ *"Kẹt do chuỗi phụ thuộc `T3 → T5 → T6`"* hoặc *"Chờ phân bổ nhân sự (An đang giữ 3 việc liên tiếp)"*.
   - **2–3 phương án đề xuất cụ thể kèm mức tác động:** Ví dụ:
     - `Chuyển T4 (An → Chi)`: giảm 2 ngày *(Đạt hạn mục tiêu!)*
     - `Rút thời lượng T5 (4n → 2n)`: giảm 2 ngày *(Đạt hạn mục tiêu!)*
   - **Thao tác nhanh 1 chạm:** Mỗi gợi ý có nút **"Mở sửa nhanh"** (mở ngay dialog của đúng công việc đó) hoặc **"Áp dụng thử & Tính lại lịch"** (cập nhật vào form/bản nháp rồi chạy lại `/api/solve`).

---

## 3. Hai phương án thuật toán để nhóm lựa chọn

| Tiêu chí | Phương án A: Đồ thị nhẹ ở Frontend | Phương án B: CP-SAT What-If ở Backend *(Khuyến nghị)* |
| :--- | :--- | :--- |
| **Cách hoạt động** | Tự dựng DAG từ kết quả đã giải (cạnh tiên quyết sát nhau + cạnh cùng thành viên nối tiếp), truy ngược từ việc trễ hạn để tìm các việc có độ dự trữ `= 0` (critical tasks). | Chỉ chạy khi `days_late > 0` trong `member` mode: gọi `solve_schedule` thử nghiệm có giới hạn số phương án (chuyển người cho việc có `queue_wait_days > 0`, thử rút thời lượng việc đường găng). |
| **Độ chính xác** | Chỉ biết *việc nào là điểm nghẽn*; không chắc chắn sau khi đổi người liệu lịch mới có kẹt chỗ khác không. | **Kiểm chứng 100% bằng CP-SAT**, trả về chính xác số ngày tiết kiệm được và đánh dấu phương án nào đạt hạn mục tiêu. |
| **Hiệu năng** | Tức thì (`< 1 ms` trên trình duyệt). | Rất nhanh với quy mô đồ án (~5–30 việc, chỉ thêm vài ms khi bị trễ; đặt `time_limit` hoặc giới hạn top `N` ứng viên). |
| **Phạm vi sửa code** | Chỉ sửa `frontend/`. | Cần mở rộng `api.py` (chạy What-If cho `member` mode và `/api/reschedule`), giữ tương thích schema `rescue_suggestions` hoặc thêm structured suggestions. |

---

## 4. Các câu hỏi cần nhóm chốt

1. Nhóm có đồng ý mở rộng `rescue_suggestions` trên backend cho `scheduling_mode == "member"` (Phương án B) hay ưu tiên giữ backend ổn định và làm Phương án A ở frontend trước?
2. Nếu chọn Phương án B:
   - API chỉ trả danh sách chuỗi `rescue_suggestions: string[]` như hiện tại, hay bổ sung thêm object có cấu trúc (`task_id`, `action_type: "reassign" | "reduce_duration"`, `target_value`, `saved_days`, `meets_deadline`) để frontend làm nút **"Áp dụng thử 1 chạm"**?
   - Có áp dụng luôn cho `/api/reschedule` (tab Tiến độ) hay chỉ `/api/solve` (tab Kế hoạch) trước?
3. Thành viên phụ trách solver/API nào sẽ phối hợp cùng UI/UX cho phần này và dự kiến làm vào milestone nào?
