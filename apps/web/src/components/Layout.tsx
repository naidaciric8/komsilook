import { AppBar, Toolbar, Typography, Button, Container } from "@mui/material";
import { Link, Outlet } from "react-router";

export function Layout() {
  return (
    <>
      <AppBar position="static">
        <Toolbar>
          <Typography variant="h6" sx={{ flexGrow: 1 }}>
            Komsilook
          </Typography>
          <Button color="inherit" component={Link} to="/">
            Map
          </Button>
          <Button color="inherit" component={Link} to="/report">
            Report a problem
          </Button>
          <Button color="inherit" component={Link} to="/petitions">
            Petitions
          </Button>
        </Toolbar>
      </AppBar>
      <Container sx={{ py: 3 }}>
        <Outlet />
      </Container>
    </>
  );
}
