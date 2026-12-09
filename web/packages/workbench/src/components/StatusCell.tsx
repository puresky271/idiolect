"use client";

import React from "react";

export type StatusTone = "pass" | "fail" | "warn" | "na" | "accent";

interface StatusCellProps {
  tone: StatusTone;
  children: React.ReactNode;
}

export function StatusCell({ tone, children }: StatusCellProps) {
  return (
    <span className="id-status" data-tone={tone}>
      {children}
    </span>
  );
}
