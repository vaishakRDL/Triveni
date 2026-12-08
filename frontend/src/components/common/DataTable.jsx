import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TablePagination from '@mui/material/TablePagination';
import TableSortLabel from '@mui/material/TableSortLabel';
import Paper from '@mui/material/Paper';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { alpha } from '@mui/material/styles';
import { useRef } from 'react';
import useAutoTableHeight from './useAutoTableHeight';

/**
 * Generic, reusable server-driven data table.
 * columns: [{ key, label, render?(row), sortable? }]
 * meta: { page, pageSize, total } (1-based page, matches backend pagination contract)
 * maxHeight: optional (e.g. '60vh') - caps the table's own height with internal scrolling and a
 * sticky header, instead of a long row list pushing the whole page down. Omit for the default
 * (grows with its content) - most lists don't need this; it's for long single-screen queues.
 * fillHeight: stretch to fill a fixed-height flex-column parent - rows scroll inside, the header
 * row stays sticky and the pagination bar stays pinned underneath (see MasterPage.jsx).
 * autoHeight (default true, used when neither of the above is set): the grid sizes itself to the
 * screen space left for it (useAutoTableHeight) - a long list scrolls inside the grid with a
 * sticky header while the page, its header/filters/actions and the pagination bar stay put. A
 * short list is unaffected (it's only a max-height). Not applied inside dialogs, which scroll
 * their own content. Pass autoHeight={false} to opt a grid out.
 */
export default function DataTable({
  columns,
  rows,
  meta,
  loading,
  onPageChange,
  onPageSizeChange,
  sortBy,
  sortDir,
  onSortChange,
  onRowClick,
  emptyMessage = 'No records found',
  tableSx,
  maxHeight,
  fillHeight = false,
  autoHeight = true,
}) {
  const containerRef = useRef(null);
  const autoMaxHeight = useAutoTableHeight(containerRef, autoHeight && !maxHeight && !fillHeight);
  const scrollsInside = !!maxHeight || fillHeight || autoMaxHeight != null;

  return (
    <Paper variant="outlined" sx={fillHeight ? { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' } : undefined}>
      <TableContainer
        ref={containerRef}
        sx={{
          maxWidth: '100%',
          overflowX: 'auto',
          ...(maxHeight ? { maxHeight, overflowY: 'auto' } : {}),
          ...(fillHeight ? { flex: 1, minHeight: 0, overflowY: 'auto' } : {}),
          ...(autoMaxHeight != null ? { maxHeight: autoMaxHeight, overflowY: 'auto' } : {}),
        }}
      >
        <Table
          size="small"
          stickyHeader={scrollsInside}
          sx={[
            {
              '& .MuiTableCell-root': { border: '1px solid', borderColor: 'divider' },
              // Head cells already get a solid background + bold/uppercase styling from the
              // theme's MuiTableCell.head override (theme.js) - no bgcolor here. A semi-
              // transparent one (action.hover) used to sit on top of that and, once the header
              // goes sticky (maxHeight below), let scrolling rows show faintly through it.
              // stickyHeader itself only adds position/z-index, not a shadow - add one so a
              // sticky header visibly floats above the content scrolling under it, and pin its
              // height so it can't be squeezed by sticky positioning.
              '& .MuiTableCell-stickyHeader': {
                height: 40,
                boxShadow: (theme) => `0 2px 4px ${alpha(theme.palette.common.black, theme.palette.mode === 'dark' ? 0.5 : 0.15)}`,
              },
            },
            ...(Array.isArray(tableSx) ? tableSx : [tableSx]),
          ]}
        >
          <TableHead>
            <TableRow>
              {columns.map((col) => (
                <TableCell key={col.key}>
                  {col.sortable ? (
                    <TableSortLabel
                      active={sortBy === col.key}
                      direction={sortBy === col.key ? sortDir?.toLowerCase() : 'asc'}
                      onClick={() => onSortChange?.(col.key)}
                    >
                      {col.label}
                    </TableSortLabel>
                  ) : (
                    col.label
                  )}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={columns.length} align="center" sx={{ py: 4 }}>
                  <CircularProgress size={28} />
                </TableCell>
              </TableRow>
            ) : rows?.length ? (
              rows.map((row, idx) => (
                <TableRow
                  key={row.id ?? idx}
                  hover={!!onRowClick}
                  onClick={() => onRowClick?.(row)}
                  sx={{ cursor: onRowClick ? 'pointer' : 'default' }}
                >
                  {columns.map((col) => (
                    <TableCell key={col.key}>{col.render ? col.render(row) : row[col.key]}</TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} align="center" sx={{ py: 4 }}>
                  <Typography variant="body2" color="text.secondary">
                    {emptyMessage}
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      {meta && (
        // TablePagination's internal toolbar doesn't wrap on its own - on a phone-width screen
        // (~360-400px) "Rows per page" + the select + "1-25 of 250" + the prev/next arrows don't
        // fit in one row. Scrolling it horizontally (rather than trying to force it to wrap, which
        // MUI's own toolbar layout resists) keeps the rest of the page from being forced wide too.
        <Box sx={{ overflowX: 'auto', flexShrink: 0 }}>
          <TablePagination
            component="div"
            count={meta.total || 0}
            page={(meta.page || 1) - 1}
            onPageChange={(e, newPage) => onPageChange?.(newPage + 1)}
            rowsPerPage={meta.pageSize || 25}
            onRowsPerPageChange={(e) => onPageSizeChange?.(parseInt(e.target.value, 10))}
            rowsPerPageOptions={[10, 25, 50, 100]}
            sx={{ '& .MuiTablePagination-toolbar': { flexWrap: 'nowrap', minWidth: 'fit-content' } }}
          />
        </Box>
      )}
    </Paper>
  );
}
