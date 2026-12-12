
import { cva } from "class-variance-authority";
import { cn } from "../../lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary-600 text-white shadow-soft hover:bg-primary-700",
        secondary:
          "border-transparent bg-primary-50 text-primary-700 hover:bg-primary-100",
        destructive:
          "border-transparent bg-red-600 text-white shadow-soft hover:bg-red-700",
        outline: "text-primary-700 border-primary-300 hover:bg-primary-50",
        success:
          "border-transparent bg-green-700 text-white shadow-soft hover:bg-green-800",
        warning:
          "border-amber-200 bg-amber-100 text-amber-900 shadow-soft hover:bg-amber-200",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

function Badge({ className, variant, ...props }) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
