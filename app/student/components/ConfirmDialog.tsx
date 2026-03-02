"use client";

type Props = {
  open: boolean;
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

export default function ConfirmDialog({
  open,
  title = "确认操作",
  message,
  confirmText = "确认",
  cancelText = "取消",
  danger,
  onConfirm,
  onClose,
}: Props) {
  if (!open) return null;

  return (
    <div className="modalMask" onMouseDown={onClose}>
      <div className="modalCard" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modalHead">{title}</div>
        <div className="modalBody">{message}</div>
        <div className="modalFoot">
          <button className="btn" onClick={onClose}>
            {cancelText}
          </button>
          <button
            className={`btn ${danger ? "btnDanger" : "btnPrimary"}`}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
