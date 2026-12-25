# Hướng Dẫn Cấu Hình Đồng Bộ Google Drive (Khuyên Dùng & Vĩnh Viễn)

Dự án NutriFit sử dụng **Google Drive AppData Sync** (ưu tiên chính) để lưu trữ trực tiếp dữ liệu sức khỏe của bạn thành tệp JSON riêng tư trong chính Google Drive cá nhân, không lo hết hạn database hay mất dữ liệu khi lâu không truy cập.

---

## 1. Biến Môi Trường Cho Đồng Bộ Google Drive

Thêm 2 biến môi trường sau vào **Vercel Project → Settings → Environment Variables**:

| Tên Biến | Mô Tả | Ví Dụ |
| :--- | :--- | :--- |
| `GOOGLE_CLIENT_ID` | OAuth 2.0 Client ID (Web application) trên Google Cloud | `123456789-xxxx.apps.googleusercontent.com` |
| `GOOGLE_CLIENT_SECRET` | OAuth 2.0 Client Secret tương ứng | `GOCSPX-xxxxxxxxxxxx` |

---

## 2. Hướng Dẫn Tạo Google OAuth Client (Chỉ làm 1 lần, ~3 phút)

1. Truy cập [Google Cloud Console](https://console.cloud.google.com/) → Tạo một Project mới (ví dụ: `NutriFit Sync`).
2. Vào **APIs & Services → Library**:
   * Tìm **Google Drive API** → bấm **Enable**.
3. Vào **Google Auth Platform** (hoặc **APIs & Services → OAuth consent screen**):
   * Chọn **External** → Điền tên app (`NutriFit`), User support email và Developer contact email (dùng chính Gmail của bạn).
   * Ở mục **Audience / Test users**: bấm **Add users** và thêm địa chỉ Gmail của bạn (nếu giữ app ở trạng thái Testing — dùng miễn phí không cần xét duyệt).
   * Ở mục **Data Access / Scopes**: thêm `.../auth/drive.appdata`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`.
4. Vào **Clients** (hoặc **Credentials → Create Credentials → OAuth client ID**):
   * Application type: **Web application**
   * **Authorized JavaScript origins**:
     * `https://healthy-tracking-tau.vercel.app`
   * **Authorized redirect URIs**:
     * `https://healthy-tracking-tau.vercel.app/api/google-auth?action=callback`
5. Sao chép **Client ID** và **Client secret** dán vào Vercel Environment Variables (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`), sau đó **Redeploy** project trên Vercel.

---

## 3. Cơ Chế Bảo Mật & Đồng Bộ Google Drive

* **Lưu trữ riêng tư (`appDataFolder`)**: Dữ liệu chỉ nằm trong thư mục ẩn riêng của ứng dụng trên Google Drive của chính bạn (`nutrifit_health_data_v1.json`). Ứng dụng **không** có quyền đọc các file Google Drive khác của bạn.
* **Cookie HttpOnly mã hóa AES-256-GCM**: `GOOGLE_CLIENT_SECRET` và `refresh_token` chỉ nằm trên serverless function `api/google-auth.js` và cookie HttpOnly đã mã hóa.
* **Conflict-Safe Merge**: Trước khi đẩy dữ liệu lên Drive, ứng dụng luôn đọc bản trên Drive và gộp an toàn theo `updatedAt` và tombstone `deletedAt`, đảm bảo sửa trên điện thoại & máy tính không bao giờ ghi đè mất dữ liệu của nhau.

---

## 4. (Tùy chọn) Backend Dự Phòng Upstash Redis / Vercel KV

Hệ thống vẫn giữ nguyên endpoint dự phòng `api/sync.js` (mã 6 số) nếu cấu hình `KV_REST_API_URL` và `KV_REST_API_TOKEN`. Xem `api/kvAdapter.js` và `api/sync.js`.
