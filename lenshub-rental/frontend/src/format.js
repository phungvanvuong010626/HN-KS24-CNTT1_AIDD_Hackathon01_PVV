export const STATUS_LABELS = {
  RESERVED: "Đã đặt",
  PICKED_UP: "Đang thuê",
  RETURNED: "Đã trả",
  CANCELLED: "Đã huỷ",
};

export const CATEGORY_LABELS = {
  CAMERA: "Máy ảnh",
  LENS: "Ống kính",
};

export const money = (value) => `${Number(value || 0).toLocaleString("vi-VN")} VND`;
