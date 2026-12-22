import React, { useCallback, useEffect, useState } from "react";
import { api } from "../../utils/api";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Button,
} from "@mui/material";


const AUTH_MSG = "Admin access required or session expired. Please log in again.";

const RecordTable = () => {
  const [records, setRecords] = useState([]);
  const [authError, setAuthError] = useState(false);

  const checkAuth = (error) => {
    const status = error.response?.status;
    if (status === 401 || status === 403) setAuthError(true);
  };

  const fetchRecords = useCallback(async () => {
    try {
      const response = await api.get(`/mng-record/records`);
      setRecords(response.data);
      setAuthError(false);
    } catch (error) {
      console.error("Error fetching records:", error);
      const status = error.response?.status;
      if (status === 401 || status === 403) setAuthError(true);
    }
  }, []);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const deleteRecord = async (record_id) => {
    try {
      await api.delete(`/mng-record/records/${record_id}`);
      alert("Successful!");
      fetchRecords(); // Refresh the list after deletion
    } catch (error) {
      console.error("Error deleting record:", error);
      checkAuth(error);
    }
  };

  return (
    <>
    {authError && <p style={{ color: "red" }}>{AUTH_MSG}</p>}
    <TableContainer component={Paper}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>ID</TableCell>
            <TableCell>User ID</TableCell>
            <TableCell>Type of Chart</TableCell>
            <TableCell>Date</TableCell>
            <TableCell>Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {records.map((record) => (
            <TableRow key={record.record_id}>
              <TableCell>{record.record_id}</TableCell>
              <TableCell>{record.user_id}</TableCell>
              <TableCell>{record.typeOfChart}</TableCell>
              <TableCell>{record.date}</TableCell>
              <TableCell>
                <Button onClick={() => deleteRecord(record.record_id)}>
                  Delete
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
    </>
  );
};

export default RecordTable;
