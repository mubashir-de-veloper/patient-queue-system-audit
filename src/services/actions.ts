import { toast } from "sonner";
import { friendlyError } from "./errors";

export async function runAction(action: () => unknown, message: string) {
  try {
    await action();
    toast.success(message);
  } catch (error) {
    toast.error(friendlyError(error));
  }
}
