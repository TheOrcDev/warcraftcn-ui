"use client";

import { useState } from "react";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
} from "@/components/ui/warcraftcn/pagination";

export default function Example() {
  const [page, setPage] = useState(1);
  return (
    <div className="grid justify-items-center gap-4">
      <Pagination aria-label="Roster pages">
        <PaginationContent>
          {[1, 2, 3].map((number) => (
            <PaginationItem key={number}>
              <PaginationLink
                className="size-11"
                href={`#squad-${number}`}
                isActive={number === page}
                onClick={() => setPage(number)}
              >
                {number}
              </PaginationLink>
            </PaginationItem>
          ))}
        </PaginationContent>
      </Pagination>
      <output id={`squad-${page}`}>Squad {page}</output>
    </div>
  );
}
