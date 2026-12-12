import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { cn } from "../../lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-white shadow-soft hover:bg-primary-600 hover:shadow-hover transform hover:-translate-y-0.5",
        destructive:
          "bg-destructive text-white shadow-soft hover:bg-red-600 hover:shadow-hover transform hover:-translate-y-0.5",
        outline:
          "border border-primary-300 bg-surface text-primary-700 shadow-soft hover:bg-primary-50 hover:text-primary-800 hover:border-primary",
        secondary:
          "bg-primary-50 text-primary-700 border border-primary-200 shadow-soft hover:bg-primary-100 hover:text-primary-800",
        ghost: "text-gray-700 hover:bg-primary/10 hover:text-primary-700",
        link: "text-primary-600 underline-offset-4 hover:underline hover:text-primary-700",
        gradient:
          "bg-gradient-to-r from-primary to-primary-600 text-white shadow-soft hover:from-primary-600 hover:to-primary-700 hover:shadow-hover transform hover:-translate-y-0.5",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-8 rounded-lg px-3.5 text-xs",
        xs: "h-7 rounded-lg px-2.5 text-xs",
        lg: "h-12 rounded-lg px-8 text-base",
        xl: "h-12 rounded-lg px-10 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

const Button = React.forwardRef(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
