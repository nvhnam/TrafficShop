import React, { useState, useEffect, useCallback } from "react";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TablePagination from "@mui/material/TablePagination";
import TableRow from "@mui/material/TableRow";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import TextField from "@mui/material/TextField";
import { authHeaders } from "../../utils/auth";
import { API_URL } from "../../utils/api";
import { translate, getLanguage } from "../../i18n/language";

const columns = [
  { id: "product_id", label: "ID", minWidth: 50 },
  { id: "product_name", label: "Name", minWidth: 50 },
  { id: "brand", label: "Brand", minWidth: 100 },
  { id: "description", label: "Description", minWidth: 200 },
  { id: "ingredients", label: "Ingredients", minWidth: 200 },
  { id: "img", label: "Image", minWidth: 10 },
  { id: "storage", label: "Storage", minWidth: 200 },
  { id: "origin", label: "Origin", minWidth: 100 },
  { id: "actions", label: "Actions", minWidth: 100 },
];

const AUTH_MSG = "Admin access required or session expired. Please log in again.";

export default function ProductTable() {
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [open, setOpen] = useState(false);
  const [dialogType, setDialogType] = useState("Add");
  const [currentRow, setCurrentRow] = useState({
    product_id: "",
    product_name: "",
    brand: "",
    description: "",
    ingredients: "",
    img: "",
    storage: "",
    origin: "",
  });

  const fetchProducts = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/mng-product/product`, {
        headers: authHeaders(),
      });
      if (response.ok) {
        const data = await response.json();
        setRows(Array.isArray(data) ? data : []);
      } else if (response.status === 401 || response.status === 403) {
        alert(AUTH_MSG);
      } else {
        alert("Failed to fetch products: " + response.statusText);
      }
    } catch (error) {
      alert("Error fetching products: " + error.message);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleOpenDialog = (type, row) => {
    setDialogType(type);
    setCurrentRow(type === "Add" ? {} : row);
    setOpen(true);
  };

  const handleCloseDialog = () => {
    setOpen(false);
    setCurrentRow({});
  };

  const handleSave = async () => {
    const url =
      dialogType === "Add"
        ? `${API_URL}/mng-product/product`
        : `${API_URL}/mng-product/product/${currentRow.product_id}`;
    const method = dialogType === "Add" ? "POST" : "PUT";
    try {
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify(currentRow),
      });

      if (response.ok) {
        await fetchProducts();
        handleCloseDialog();
        alert("Successful!");
      } else if (response.status === 409) {
        alert(translate(getLanguage(), "admin.readOnly"));
      } else if (response.status === 401 || response.status === 403) {
        alert(AUTH_MSG);
      } else {
        alert("Failed to save: " + response.statusText);
      }
    } catch (error) {
      alert("Error saving to database: " + error.message);
    }
  };

  const handleDelete = async (product_id) => {
    try {
      const response = await fetch(
        `${API_URL}/mng-product/product/${product_id}`,
        {
          method: "DELETE",
          headers: authHeaders(),
        }
      );
      if (response.ok) {
        setRows(rows.filter((row) => row.product_id !== product_id));
        alert("Product deleted successfully!");
      } else if (response.status === 409) {
        alert(translate(getLanguage(), "admin.readOnly"));
      } else if (response.status === 401 || response.status === 403) {
        alert(AUTH_MSG);
      } else {
        alert("Failed to delete the row: " + response.statusText);
      }
    } catch (error) {
      alert("Error deleting the row: " + error.message);
    }
  };

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(+event.target.value);
    setPage(0);
  };

  return (
    <div>
      <Paper
        sx={{
          width: "100%",
          padding: "0",
          marginTop: "6rem 0",
        }}>
        <Button
          variant="contained"
          color="primary"
          onClick={() => handleOpenDialog("Add")}>
          Add New
        </Button>
        <TableContainer sx={{ maxHeight: 480 }}>
          <Table stickyHeader aria-label="sticky table">
            <TableHead>
              <TableRow>
                {columns.map((column) => (
                  <TableCell
                    key={column.id}
                    align={column.align}
                    style={{ minWidth: column.minWidth }}>
                    {column.label}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows
                .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                .map((row) => {
                  return (
                    <TableRow
                      hover
                      role="checkbox"
                      tabIndex={-1}
                      key={row.product_id}>
                      {columns.map((column) => {
                        const value = row[column.id];
                        return (
                          <TableCell key={column.id} align={column.align}>
                            {value}
                          </TableCell>
                        );
                      })}
                      <TableCell>
                        <Button onClick={() => handleOpenDialog("Update", row)}>
                          Update
                        </Button>
                        <Button onClick={() => handleDelete(row.product_id)}>
                          Delete
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          rowsPerPageOptions={[10, 25, 100]}
          component="div"
          count={rows.length}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={handleChangePage}
          onRowsPerPageChange={handleChangeRowsPerPage}
        />
      </Paper>
      <Dialog open={open} onClose={handleCloseDialog}>
        <DialogTitle>{dialogType} Product</DialogTitle>
        <DialogContent>
          {columns.map(
            (column) =>
              column.id !== "actions" && (
                <TextField
                  key={column.id}
                  margin="dense"
                  label={column.label}
                  fullWidth
                  value={currentRow[column.id] || ""}
                  onChange={(e) =>
                    setCurrentRow({
                      ...currentRow,
                      [column.id]: e.target.value,
                    })
                  }
                />
              )
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button onClick={handleSave}>Save</Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
