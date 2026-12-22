import * as React from "react";
import PropTypes from "prop-types";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import { Link } from "react-router-dom";
import { isTokenValid, useStoredUser } from "../../utils/auth";
import HeaderSub from "../Home/HeaderSub";
import ProductTable from "./ProductTable";
import NutrientsTable from "./NutrientsTable";
import CategoryTable from "./CategoryTable";
import RecordTable from "./RecordTable";
import UserTable from "./UserTable";

function TabPanel(props) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`horizontal-tabpanel-${index}`}
      aria-labelledby={`horizontal-tab-${index}`}
      {...other}
    >
      {value === index && (
        <Box sx={{ p: 3 }}>
          <Typography component="div">{children}</Typography>
        </Box>
      )}
    </div>
  );
}

TabPanel.propTypes = {
  children: PropTypes.node,
  index: PropTypes.number.isRequired,
  value: PropTypes.number.isRequired,
};

function a11yProps(index) {
  return {
    id: `horizontal-tab-${index}`,
    "aria-controls": `horizontal-tabpanel-${index}`,
  };
}

export default function HorizontalTabs() {
  const [value, setValue] = React.useState(0);
  const storedUser = useStoredUser();

  const handleChange = (event, newValue) => {
    setValue(newValue);
  };

  if (!(storedUser?.is_admin && isTokenValid())) {
    return (
      <div>
        <HeaderSub />
        <div style={{ marginTop: "4rem", textAlign: "center" }}>
          <p>Admin access required. Please log in with an admin account.</p>
          <Link to="/login">Go to login</Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <HeaderSub />
      <main id="main" className="ts-main ts-container" style={{ paddingTop: 24 }}>
        <Box
          sx={{
            flexGrow: 1,
            bgcolor: "background.paper",
            display: "flex",
            flexDirection: "column",
            minHeight: 600,
            borderRadius: 2,
          }}
        >
          <Tabs
            orientation="horizontal"
            variant="scrollable"
            value={value}
            onChange={handleChange}
            aria-label="Horizontal tabs example"
            sx={{ borderBottom: 1, borderColor: "divider" }}
          >
            <Tab label="Products" {...a11yProps(0)} />
            <Tab label="Nutrients" {...a11yProps(1)} />
            <Tab label="Categories" {...a11yProps(2)} />
            <Tab label="Records" {...a11yProps(3)} />
            <Tab label="Users" {...a11yProps(4)} />
          </Tabs>
          <TabPanel value={value} index={0}>
            <ProductTable />
          </TabPanel>
          <TabPanel value={value} index={1}>
            <NutrientsTable />
          </TabPanel>
          <TabPanel value={value} index={2}>
            <CategoryTable />
          </TabPanel>
          <TabPanel value={value} index={3}>
            <RecordTable />
          </TabPanel>
          <TabPanel value={value} index={4}>
            <UserTable />
          </TabPanel>
        </Box>
      </main>
    </div>
  );
}
