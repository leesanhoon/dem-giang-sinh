# Đêm Giáng Sinh — chương 1

Game phiêu lưu rùng rợn nhẹ, 3D, camera nhìn ngang (kiểu Little Nightmares), chạy trên trình duyệt máy tính. Búp bê vải Bông phải lẻn qua chú lính Kẹp Hạt Dẻ khổng lồ để về lại đỉnh cây thông.

- Chơi: https://giangsinh.tanninh.id.vn (chưa đăng)
- Điều khiển: A/D đi · W/S quay người đi vào trong/ra ngoài · Shift chạy · Space nhảy/bám mép · C cúi/nấp/bám chặt · giữ E đẩy kéo, bấm E dùng · Esc tạm dừng · M tắt tiếng

## Cấu trúc
- `game/config.js` số liệu cân chỉnh · `game/level.js` bản đồ · `game/sim.js` logic (không phụ thuộc three.js, chạy được trong node)
- `game/gfx.js` hình 3D (three.js r186, mọi mô hình dựng bằng code) · `game/audio.js` âm thanh · `game/main.js` vòng lặp, menu, lưu
- `tools/sim-test.cjs` bot đi trọn chương + các ca bị bắt/nấp/tiếng động + cầu thang + không lọt vào vật rắn
- `tools/clip-check.cjs` so hình 3D với khối va chạm: Bông/lính không đi xuyên đồ, mặt đứng khớp hình, dáng búp bê vừa hộp va chạm · `tools/pose-shots.cjs` chụp cận dáng (bò, leo, nhảy, rơi, đẩy) · `tools/shots.cjs` chụp màn hình từng khu · `tools/play-check.cjs` kiểm bằng phím thật

## Âm thanh
Bản ghi âm thật từ Freesound, giấy phép CC0. Danh sách và nguồn: `game/audio/CREDITS.md`.
