import { createContext, useContext } from "react";
export const RegisterContext = createContext();
export const useRegister = () => useContext(RegisterContext);
