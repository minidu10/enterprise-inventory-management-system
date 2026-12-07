import AddIcon from '@mui/icons-material/Add'
import EditIcon from '@mui/icons-material/Edit'
import KeyIcon from '@mui/icons-material/Key'
import { Box, Button, Chip, IconButton, Paper, Table, TableBody, TableCell, TableHead, TableRow, Tooltip } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { z } from 'zod'
import { api } from '../api/client'
import { useInvalidate } from '../api/hooks'
import { ROLES, type User } from '../api/types'
import { PageHeader, StatusChip, TableStatus } from '../components/common'
import { FormDialog, type FieldDef } from '../components/FormDialog'
import { notify } from '../lib/notify'

const roleOptions = ROLES.map((r) => ({ value: r, label: r }))
const password = z.string().min(8, 'At least 8 characters')

const createSchema = z.object({
  email: z.email('Enter a valid email'),
  fullName: z.string().trim().min(1, 'Required').max(100),
  role: z.enum(ROLES),
  password,
})
const updateSchema = z.object({
  fullName: z.string().trim().min(1, 'Required').max(100),
  role: z.enum(ROLES),
  isActive: z.boolean(),
})
const resetSchema = z.object({ newPassword: password })

const createFields: FieldDef[] = [
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'fullName', label: 'Full name' },
  { name: 'role', label: 'Role', type: 'select', options: roleOptions, helperText: 'Admin: everything · Manager: edit master data · Staff: move stock' },
  { name: 'password', label: 'Temporary password', type: 'password', helperText: 'Needs upper and lower case, a digit and a symbol' },
]
const updateFields: FieldDef[] = [
  { name: 'fullName', label: 'Full name' },
  { name: 'role', label: 'Role', type: 'select', options: roleOptions },
  { name: 'isActive', label: 'Active (can log in)', type: 'switch' },
]

export function UsersPage() {
  const invalidate = useInvalidate()
  const { data, isLoading, error } = useQuery({ queryKey: ['users'], queryFn: () => api<User[]>('/users') })
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<User | null>(null)
  const [resetting, setResetting] = useState<User | null>(null)

  return (
    <>
      <PageHeader
        title="Users"
        subtitle="Who can sign in, and what they can do"
        actions={<Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreating(true)}>New user</Button>}
      />
      <Paper variant="outlined">
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Email</TableCell>
                <TableCell>Role</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              <TableStatus colSpan={5} loading={isLoading} error={error} empty={data?.length === 0} />
              {data?.map((u) => (
                <TableRow key={u.id} hover>
                  <TableCell>{u.fullName}</TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell>{u.roles.map((r) => <Chip key={r} size="small" label={r} sx={{ mr: 0.5 }} />)}</TableCell>
                  <TableCell><StatusChip active={u.isActive} /></TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <Tooltip title="Edit"><IconButton size="small" onClick={() => setEditing(u)}><EditIcon fontSize="small" /></IconButton></Tooltip>
                    <Tooltip title="Reset password"><IconButton size="small" onClick={() => setResetting(u)}><KeyIcon fontSize="small" /></IconButton></Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </Paper>

      <FormDialog
        open={creating}
        title="New user"
        fields={createFields}
        schema={createSchema}
        defaultValues={{ role: 'Staff' }}
        submitLabel="Create"
        onClose={() => setCreating(false)}
        onSubmit={async (values) => {
          await api('/users', { method: 'POST', body: values })
          notify.success('User created')
          await invalidate('users')
        }}
      />
      <FormDialog
        open={editing !== null}
        title={`Edit ${editing?.fullName ?? 'user'}`}
        fields={updateFields}
        schema={updateSchema}
        defaultValues={editing ? { fullName: editing.fullName, role: editing.roles[0] ?? 'Staff', isActive: editing.isActive } : {}}
        onClose={() => setEditing(null)}
        onSubmit={async (values) => {
          await api(`/users/${editing!.id}`, { method: 'PUT', body: values })
          notify.success('User updated')
          await invalidate('users')
        }}
      />
      <FormDialog
        open={resetting !== null}
        title={`Reset password for ${resetting?.fullName ?? ''}`}
        fields={[{ name: 'newPassword', label: 'New password', type: 'password' }]}
        schema={resetSchema}
        defaultValues={{}}
        submitLabel="Reset password"
        onClose={() => setResetting(null)}
        onSubmit={async (values) => {
          await api(`/users/${resetting!.id}/reset-password`, { method: 'POST', body: values })
          notify.success('Password reset')
        }}
      />
    </>
  )
}
