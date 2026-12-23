# IPTV Playlist

Mở [trình tạo playlist](https://nhan-iptv.vercel.app/) hoặc [bản GitHub Pages](https://hotrungnhan.github.io/All-In-One-IPTV/), chọn cấu hình rồi sao chép URL vào ứng dụng IPTV.

- **HTTP** dùng các kênh từ danh sách HTTP của [kho gốc](https://github.com/khanh71/All-In-One-IPTV/blob/main/http-iptv.m3u).
- **UDP** hiển thị nhà mạng FPT, Viettel và VNPT/MyTV. FPT dùng UDP, Viettel và VNPT dùng RTP theo [nguồn multicast](https://github.com/ntd249/ntdiptv).
- **Dùng udpxy** được bật mặc định trong chế độ UDP. Thay địa chỉ bằng URL của bạn, ví dụ `http://192.168.1.1:4022` hoặc `https://router.example/iptv`. URL M3U thay đổi ngay khi nhập.
- **Chọn nhóm kênh** cho phép bật hoặc tắt từng nhóm. Các kênh quảng cáo được bỏ qua mặc định. Chọn nhóm **Quảng cáo** để đưa chúng vào.

URL M3U trả về playlist ngay khi được yêu cầu, nên ứng dụng IPTV có thể mở trực tiếp. Với udpxy, ứng dụng kết nối đến địa chỉ udpxy đã chọn để xem; máy chủ Vercel chỉ tạo M3U. [Tài liệu udpxy](https://github.com/pcherenkov/udpxy/blob/master/chipmunk/doc/en/udpxy.1)

## Liên kết trực tiếp

| Nguồn | Playlist gốc | Qua udpxy ở 192.168.1.1:4022 |
| --- | --- | --- |
| HTTP | [http.m3u](https://nhan-iptv.vercel.app/http.m3u) | |
| FPT | [fpt.udp.m3u](https://nhan-iptv.vercel.app/fpt.udp.m3u) | [FPT udpxy](https://nhan-iptv.vercel.app/fpt.udp.m3u?proxy=http%3A%2F%2F192.168.1.1%3A4022) |
| Viettel | [viettel.udp.m3u](https://nhan-iptv.vercel.app/viettel.udp.m3u) | [Viettel udpxy](https://nhan-iptv.vercel.app/viettel.udp.m3u?proxy=http%3A%2F%2F192.168.1.1%3A4022) |
| VNPT / MyTV | [vnpt.udp.m3u](https://nhan-iptv.vercel.app/vnpt.udp.m3u) | [VNPT udpxy](https://nhan-iptv.vercel.app/vnpt.udp.m3u?proxy=http%3A%2F%2F192.168.1.1%3A4022) |

Có thể lặp tham số `group` để lấy nhiều nhóm. Ví dụ [VNPT qua udpxy chỉ lấy nhóm VTV](https://nhan-iptv.vercel.app/vnpt.udp.m3u?proxy=http%3A%2F%2F192.168.1.1%3A4022&group=VTV). Các URL GitHub Pages đã xuất bản như [192.168.1.1:4022/fpt.udp.m3u](https://hotrungnhan.github.io/All-In-One-IPTV/192.168.1.1:4022/fpt.udp.m3u) vẫn truy cập được.

## Dữ liệu

Vercel và GitHub Actions dùng chung bộ đọc M3U trong [lib/playlist.js](lib/playlist.js). Bộ đọc lấy playlist trực tiếp từ nguồn, áp dụng [các URL logo thay thế](lib/logo-overrides.json) và nhận diện nhóm kênh qua thông tin trong M3U. Vercel dùng các tệp M3U đã lưu trong kho khi nguồn tạm thời không tải được.

GitHub Actions tạo lại các tệp M3U trong kho và xuất bản GitHub Pages lúc 01:17 giờ Việt Nam mỗi ngày. Cấu hình link tĩnh nằm trong [profiles.json](profiles.json). Có thể chạy [Publish IPTV playlists](https://github.com/hotrungnhan/All-In-One-IPTV/actions/workflows/refresh.yml) để cập nhật ngay.
