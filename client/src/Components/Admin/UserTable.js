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

const UserTable = () => {
  const [users, setUsers] = useState([]);
  const [authError, setAuthError] = useState(false);

  const checkAuth = (error) => {
    const status = error.response?.status;
    if (status === 401 || status === 403) setAuthError(true);
  };

  const fetchUsers = useCallback(async () => {
    try {
      const response = await api.get(`/mng-user/users`);
      setUsers(response.data);
      setAuthError(false);
    } catch (error) {
      console.error("Error fetching users:", error);
      const status = error.response?.status;
      if (status === 401 || status === 403) setAuthError(true);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const deleteUser = async (user_id) => {
    try {
      await api.delete(`/mng-user/users/${user_id}`);
      fetchUsers(); // Refresh the list after deletion
    } catch (error) {
      console.error("Error deleting user:", error);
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
            <TableCell>User ID</TableCell>
            <TableCell>Username</TableCell>
            <TableCell>Email</TableCell>
            <TableCell>Age</TableCell>
            <TableCell>Verified</TableCell>
            <TableCell>Admin</TableCell>
            <TableCell>Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.user_id}>
              <TableCell>{user.user_id}</TableCell>
              <TableCell>{user.username}</TableCell>
              <TableCell>{user.email}</TableCell>
              <TableCell>{user.age}</TableCell>
              <TableCell>{user.is_verified ? "Yes" : "No"}</TableCell>
              <TableCell>{user.is_admin ? "Yes" : "No"}</TableCell>
              <TableCell>
                <Button onClick={() => deleteUser(user.user_id)}>Delete</Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
    </>
  );
};

export default UserTable;
