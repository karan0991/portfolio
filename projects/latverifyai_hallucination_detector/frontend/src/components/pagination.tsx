type PaginationProps = {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
};

export default function Pagination({
  currentPage,
  totalPages,
  onPageChange,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <div
      style={{
        display: "flex",
        justifyContent: "flex-end",
        alignItems: "center",
        gap: "10px",
        marginTop: "20px",
      }}
    >
      <button
        onClick={() => onPageChange(Math.max(currentPage - 1, 1))}
        disabled={currentPage === 1}
        style={{
          width: "36px",
          height: "36px",
          borderRadius: "10px",
          border: "1px solid #e4dff1",
          backgroundColor: currentPage === 1 ? "#f4f1fb" : "#faf8ff",
          color: currentPage === 1 ? "#b5abc9" : "#7c3aed",
          cursor: currentPage === 1 ? "not-allowed" : "pointer",
          fontSize: "18px",
          fontWeight: 700,
        }}
      >
        ‹
      </button>

      <span
        style={{
          fontSize: "14px",
          color: "#6b7280",
          fontWeight: 500,
        }}
      >
        {currentPage} / {totalPages}
      </span>

      <button
        onClick={() => onPageChange(Math.min(currentPage + 1, totalPages))}
        disabled={currentPage === totalPages}
        style={{
          width: "36px",
          height: "36px",
          borderRadius: "10px",
          border: "1px solid #e4dff1",
          backgroundColor: currentPage === totalPages ? "#f4f1fb" : "#faf8ff",
          color: currentPage === totalPages ? "#b5abc9" : "#7c3aed",
          cursor: currentPage === totalPages ? "not-allowed" : "pointer",
          fontSize: "18px",
          fontWeight: 700,
        }}
      >
        ›
      </button>
    </div>
  );
}