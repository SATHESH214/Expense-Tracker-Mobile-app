import AsyncStorage from "@react-native-async-storage/async-storage";

const EXPENSES_KEY = "expenses";

export const getExpenses = async () => {
    try {
        const data = await AsyncStorage.getItem(EXPENSES_KEY);
        return data ? JSON.parse(data) : [];
    } catch (error) {
        console.log("Error getting expenses:", error);
        return [];
    }
};

export const saveExpenses = async (expenses) => {
    try {
        await AsyncStorage.setItem(EXPENSES_KEY, JSON.stringify(expenses));
    } catch (error) {
        console.log("Error saving expenses:", error);
    }
};

export const addExpenseToStorage = async (expense) => {
    try {
        const existingExpenses = await getExpenses();
        const updatedExpenses = [expense, ...existingExpenses];
        await saveExpenses(updatedExpenses);
        return updatedExpenses;
    } catch (error) {
        console.log("Error adding expense:", error);
        return [];
    }
};

export const deleteExpenseFromStorage = async (id) => {
    try {
        const existingExpenses = await getExpenses();
        const updatedExpenses = existingExpenses.filter((item) => item.id !== id);
        await saveExpenses(updatedExpenses);
        return updatedExpenses;
    } catch (error) {
        console.log("Error deleting expense:", error);
        return [];
    }
};

export const updateExpenseInStorage = async (updatedExpense) => {
    try {
        const existingExpenses = await getExpenses();

        const updatedExpenses = existingExpenses.map((item) =>
            item.id === updatedExpense.id ? updatedExpense : item
        );

        await saveExpenses(updatedExpenses);
        return updatedExpenses;
    } catch (error) {
        console.log("Error updating expense:", error);
        return [];
    }
};

export const clearExpenses = async () => {
    try {
        await AsyncStorage.removeItem(EXPENSES_KEY);
    } catch (error) {
        console.log("Error clearing expenses:", error);
    }
};