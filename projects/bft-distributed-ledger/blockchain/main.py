# CLI entry point

from main_task_1_and_2 import task1_and_2_demo
from main_task_3 import query_item_flow

def main():
    while True:
        print("====Distributed Inventory Management System=====")
        print("  1) Submit record  (Tasks 1 + 2)")
        print("  2) Query item     (Task 3)")
        print("  3) Exit")
        choice = input("\nChoose an option: ").strip()

        if choice == "1":
            task1_and_2_demo()
        elif choice == "2":
            query_item_flow()
        elif choice == "3":
            print("Exiting.")
            break
        else:
            print("[!] Invalid choice. Please enter 1, 2, or 3.")

if __name__ == "__main__":
    main()