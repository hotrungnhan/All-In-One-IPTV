# All-In-One IPTV

Danh sách kênh HTTP và multicast cho FPT, Viettel và VNPT/MyTV. Mở trình tạo playlist, chọn nguồn và nhóm kênh, rồi sao chép URL M3U vào ứng dụng IPTV. [Vercel](https://nhan-iptv.vercel.app/)

## Nguồn dữ liệu và ghi công

- Cảm ơn **khanh71** đã xây dựng dự án gốc và duy trì danh sách kênh HTTP. Kho hiện tại là bản fork của dự án này và lấy danh sách HTTP từ tệp nguồn của tác giả. [khanh71/All-In-One-IPTV](https://github.com/khanh71/All-In-One-IPTV) · [Nguồn HTTP](https://github.com/khanh71/All-In-One-IPTV/blob/main/http-iptv.m3u)
- Cảm ơn **ntd249** đã tổng hợp và chia sẻ danh sách multicast cho ba nhà mạng. FPT lấy từ `fptudp`, Viettel từ `viettelrtp`, và VNPT/MyTV từ `mytvrtp`. [ntd249/ntdiptv](https://github.com/ntd249/ntdiptv)
- Logo được tải từ bản fork **hotrungnhan/logochannel**, gồm ảnh có sẵn của **ntd249** và ảnh bổ sung. Các thay đổi để TV có thể tải logo từ GitHub đã được gửi về upstream. [Kho logo gốc](https://github.com/ntd249/logochannel) · [Bản fork logo](https://github.com/hotrungnhan/logochannel) · [PR bổ sung logo](https://github.com/ntd249/logochannel/pull/1) · [PR cập nhật playlist](https://github.com/ntd249/ntdiptv/pull/2)

Bản fork này bổ sung nhóm kênh, bộ lọc và trình tạo URL udpxy. Ứng dụng IPTV tải tệp M3U rồi kết nối trực tiếp tới nguồn phát hoặc udpxy của bạn.

## Cách sử dụng

1. Mở [trình tạo playlist](https://nhan-iptv.vercel.app/) và chọn **HTTP** hoặc **UDP**. Với **UDP**, chọn FPT, Viettel hoặc VNPT/MyTV. Playlist FPT dùng UDP, còn Viettel và VNPT/MyTV dùng RTP.
2. Giữ **Dùng udpxy** nếu bạn chạy udpxy trong mạng của mình. Thay địa chỉ mẫu `http://192.168.1.1:4022` bằng địa chỉ của bạn. Bỏ chọn nếu ứng dụng có thể nhận multicast trực tiếp từ mạng IPTV của nhà mạng. [Tài liệu udpxy](https://github.com/pcherenkov/udpxy/blob/master/chipmunk/doc/en/udpxy.1)
3. Bật **Chọn nhóm kênh** nếu chỉ muốn lấy một số nhóm. Playlist mặc định bỏ qua kênh quảng cáo. Có thể đưa các kênh này vào bằng cách chọn **Quảng cáo**.
4. Bấm **Sao chép URL** rồi dán vào mục thêm playlist bằng URL trong ứng dụng IPTV. Chọn **Tải M3U** nếu ứng dụng yêu cầu tệp.

### Liên kết trực tiếp

| Nguồn | Playlist | Playlist qua udpxy mẫu |
| --- | --- | --- |
| HTTP | [http.m3u](https://nhan-iptv.vercel.app/http.m3u) | |
| FPT | [fpt.udp.m3u](https://nhan-iptv.vercel.app/fpt.udp.m3u) | [FPT udpxy](https://nhan-iptv.vercel.app/fpt.udp.m3u?proxy=http%3A%2F%2F192.168.1.1%3A4022) |
| Viettel | [viettel.udp.m3u](https://nhan-iptv.vercel.app/viettel.udp.m3u) | [Viettel udpxy](https://nhan-iptv.vercel.app/viettel.udp.m3u?proxy=http%3A%2F%2F192.168.1.1%3A4022) |
| VNPT / MyTV | [vnpt.udp.m3u](https://nhan-iptv.vercel.app/vnpt.udp.m3u) | [VNPT udpxy](https://nhan-iptv.vercel.app/vnpt.udp.m3u?proxy=http%3A%2F%2F192.168.1.1%3A4022) |

Có thể truyền `proxy` để đặt địa chỉ udpxy và lặp tham số `group` để chọn nhiều nhóm. `group=VTV` và `group=01 VTV` cho cùng kết quả. [Ví dụ VNPT qua udpxy chỉ lấy nhóm VTV](https://nhan-iptv.vercel.app/vnpt.udp.m3u?proxy=http%3A%2F%2F192.168.1.1%3A4022&group=01%20VTV)

## Cập nhật dữ liệu

Bốn tệp trong [`data/`](data/) được tạo từ các playlist upstream. Nhóm kênh được ghi trực tiếp vào `group-title` theo thứ tự từ `01 VTV` đến `16 Khác`. Cờ `tvg-tag="ads"` đánh dấu các kênh quảng cáo. [Quy tắc phân nhóm](scripts/groups.ts)

GitHub Actions chạy [`scripts/refresh.ts`](scripts/refresh.ts) hằng ngày lúc 01:17 giờ Việt Nam. Script nhập các playlist upstream và cập nhật `data/`. Vercel đọc các tệp M3U trên nhánh `main` và dùng bản sao đi kèm bản triển khai khi GitHub tạm thời không truy cập được. [Workflow cập nhật](.github/workflows/refresh.yml)

## Đóng góp

### Chạy trên máy

Dự án dùng Bun để chạy TypeScript, React, Vite và Tailwind CSS cho giao diện, Hono cho API. Cài Bun rồi chạy các lệnh sau.

```sh
git clone https://github.com/hotrungnhan/All-In-One-IPTV.git
cd All-In-One-IPTV
bun install --frozen-lockfile
bun run dev
```

Mở `http://localhost:5173/`. Vite phục vụ giao diện và API trên cùng địa chỉ, còn API đọc playlist trong `data/`. Dùng `bun run build` để kiểm tra bản dựng trước khi gửi PR.

### Báo lỗi hoặc gửi PR

- Khi mô tả lỗi, ghi rõ nhà mạng, tên kênh, ứng dụng hoặc TV đang dùng, và chế độ HTTP, multicast hay udpxy. Nếu lỗi nằm trong playlist nguồn, ghi rõ tệp upstream để người bảo trì có thể đối chiếu. [Báo lỗi nguồn HTTP](https://github.com/khanh71/All-In-One-IPTV/issues) · [Báo lỗi kho logo](https://github.com/ntd249/logochannel/issues)
- Đổi logo bằng cách trỏ `tvg-logo` trong [`data/`](data/) tới ảnh ở [bản fork logo](https://github.com/hotrungnhan/logochannel). Khi đồng bộ, script giữ logo đã lưu. Kênh mới sẽ có ảnh sau khi được thêm `tvg-logo`. Khi thay đổi cách phân nhóm, sửa [quy tắc phân nhóm](scripts/groups.ts) và ghi rõ danh sách đã kiểm tra.
- Sau khi sửa quy tắc phân nhóm, chạy lệnh dưới đây để cập nhật playlist rồi kiểm tra diff trong `data/`.

  ```sh
  bun scripts/refresh.ts
  ```

- Fork kho này, tạo nhánh riêng và mở PR vào nhánh `main`. Trong PR, mô tả thay đổi, ghi công các nguồn đã dùng và nêu cách kiểm tra. [Gửi pull request](https://github.com/hotrungnhan/All-In-One-IPTV/pulls)
