import { createSlice } from "@reduxjs/toolkit";
import { isTokenValid } from "@/shared/helpers/tokenTools";

const storedToken = localStorage.getItem("token");
const dashboardSlice = createSlice({
  name: "dashboard",
  initialState: {
    isLoading: false,
    error: "",
    defaultDialogOpen: false,
    categories: [],
    auth: {
      isAuthenticated: isTokenValid(storedToken),
      user: isTokenValid(storedToken) ? localStorage.getItem("user") : null,
      token: isTokenValid(storedToken) ? storedToken : null,
    },
  },
  reducers: {
    setLoading: (state, action) => {
      state.isLoading = action.payload;
    },
    setError: (state, action) => {
      state.error = action.payload;
    },
    setDefaultDialogOpen: (state, action) => {
      state.defaultDialogOpen = action.payload;
    },
    setCategories: (state, action) => {
      state.categories = action.payload;
    },
    setLogin: (state, action) => {
      state.auth = action.payload;
    },
    logout: (state) => {
      state.auth = {
        isAuthenticated: false,
        user: null,
        token: null,
      };
      localStorage.removeItem("isAuthenticated");
      localStorage.removeItem("token");
      localStorage.removeItem("user");
    },
  },
});
export const {
  setLoading,
  setError,
  setDefaultDialogOpen,
  setCategories,
  setLogin,
  logout,
} = dashboardSlice.actions;
export default dashboardSlice.reducer;
