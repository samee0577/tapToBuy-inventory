import { useState } from 'react';
import { ChevronRight, FolderOpen, KeyRound, Plus, SunMoon, Users } from 'lucide-react';
import { Link } from 'react-router-dom';

import {
  hasDashboardFinancials,
  type CategoryDto,
  type DashboardRange,
  type UserDto,
} from '@inventory/shared';

import {
  BigButton,
  BigLink,
  BottomSheet,
  Card,
  Chip,
  ChipRow,
  Empty,
  ErrorText,
  FieldLabel,
  ListRow,
  Loading,
  Option,
  PageTitle,
  ProductThumb,
  Screen,
  Stat,
  TextInput,
} from '@/components/kit';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/components/ui/toast';
import {
  errorMessage,
  useCategories,
  useCreateCategory,
  useCreateUser,
  useDashboard,
  useListState,
  useResetPassword,
  useUpdateCategory,
  useUpdateUser,
  useUsers,
} from '@/hooks/use-api';
import { useAuth } from '@/hooks/use-auth';
import { money, plural } from '@/lib/format';

/* -------------------------------------------------------------------------- */
/* Home (owner)                                                                 */
/* -------------------------------------------------------------------------- */

const RANGES: Array<{ value: DashboardRange; label: string }> = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'This week' },
  { value: '30d', label: 'This month' },
];

export function HomePage() {
  const { user } = useAuth();
  const [range, setRange] = useState<DashboardRange>('today');
  const dashboard = useDashboard(range);
  const data = dashboard.data;
  const owner = data && hasDashboardFinancials(data) ? data : null;
  const firstName = user?.name.split(/\s+/)[0] ?? '';

  return (
    <Screen>
      <PageTitle title={`Hello ${firstName}`} sub="How the shop is doing" />
      <ChipRow>
        {RANGES.map((option) => (
          <Chip
            key={option.value}
            active={range === option.value}
            onClick={() => setRange(option.value)}
          >
            {option.label}
          </Chip>
        ))}
      </ChipRow>

      {dashboard.isPending ? <Loading /> : null}
      <ErrorText>{dashboard.isError ? errorMessage(dashboard.error) : null}</ErrorText>

      {owner ? (
        <>
          <Card className="grid grid-cols-2 gap-4">
            <Stat label="Sales" value={money(owner.financials.salesRevenue)} />
            <Stat label="Profit" value={money(owner.financials.realizedProfit)} tone="good" />
            <Stat label="Items sold" value={owner.financials.unitsSold} />
            <Stat label="Returned" value={owner.financials.unitsReturned} />
          </Card>

          {/*
           * The owner's main action sits just above the tab bar on a phone, where the
           * thumb rests, instead of halfway up the screen. On a laptop it stays inline.
           */}
          <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4rem+max(0.5rem,env(safe-area-inset-bottom)))] z-20 bg-gradient-to-t from-background from-60% to-transparent px-4 pt-6 pb-3 lg:pointer-events-auto lg:static lg:mt-3 lg:bg-none lg:p-0">
            <BigLink to="/sell" className="pointer-events-auto mx-auto max-w-2xl">
              Record a sale
            </BigLink>
          </div>

          <Section
            title="Running low"
            action={
              owner.counts.lowStockVariants + owner.counts.outOfStockVariants > 0 ? (
                <Link to="/products?show=low" className="text-sm font-medium text-primary">
                  See all
                </Link>
              ) : null
            }
          >
            {owner.lowStockItems.length === 0 ? (
              <p className="py-3 text-[15px] text-muted-foreground">Nothing is running low.</p>
            ) : (
              owner.lowStockItems
                .slice(0, 6)
                .map((item) => (
                  <ListRow
                    key={item.variantId}
                    to={`/products/${item.productId}`}
                    leading={
                      <ProductThumb name={item.productName} imageUrl={item.imageUrl} size={48} />
                    }
                    title={item.productName}
                    sub={`${item.size} / ${item.color}`}
                    trailing={
                      <span
                        className={
                          item.stockQuantity <= 0
                            ? 'font-bold text-stock-out-of-stock'
                            : 'font-bold text-stock-low-text'
                        }
                      >
                        {item.stockQuantity <= 0 ? 'Sold out' : `${item.stockQuantity} left`}
                      </span>
                    }
                  />
                ))
            )}
          </Section>

          <Section title="Best sellers">
            {owner.topProfitableVariants.length === 0 ? (
              <p className="py-3 text-[15px] text-muted-foreground">No sales in this period yet.</p>
            ) : (
              owner.topProfitableVariants
                .slice(0, 5)
                .map((item) => (
                  <ListRow
                    key={item.variantId}
                    to={`/products/${item.productId}`}
                    leading={
                      <ProductThumb name={item.productName} imageUrl={item.imageUrl} size={48} />
                    }
                    title={item.productName}
                    sub={`${item.size} / ${item.color} · ${plural(item.unitsSold, 'sold', 'sold')}`}
                    trailing={
                      <span className="tabular font-bold text-profit-positive">
                        {money(item.profit)}
                      </span>
                    }
                  />
                ))
            )}
          </Section>

          <Section title="Sales by person">
            {owner.staffSales.length === 0 ? (
              <p className="py-3 text-[15px] text-muted-foreground">No sales in this period yet.</p>
            ) : (
              owner.staffSales.map((person) => (
                <ListRow
                  key={person.id}
                  title={person.name}
                  sub={plural(person.unitsSold, 'item') + ' sold'}
                  trailing={<span className="tabular font-bold">{money(person.revenue)}</span>}
                />
              ))
            )}
          </Section>
          {/* Room to scroll the last row clear of the pinned Record a sale button. */}
          <div aria-hidden className="h-20 lg:hidden" />
        </>
      ) : null}
    </Screen>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* More (owner)                                                                 */
/* -------------------------------------------------------------------------- */

export function MorePage() {
  const { user } = useAuth();
  return (
    <Screen>
      <PageTitle title="More" />
      <MoreLink
        to="/more/categories"
        icon={FolderOpen}
        title="Categories"
        sub="Shirts, trousers, kurtas…"
      />
      <MoreLink
        to="/more/staff"
        icon={Users}
        title="Staff"
        sub="Who can sign in, and reset passwords"
      />
      <MoreLink
        to="/more/appearance"
        icon={SunMoon}
        title="Appearance"
        sub="Light, dark, or follow your phone"
      />
      <MoreLink
        to="/me"
        icon={KeyRound}
        title="My account"
        sub={user ? `${user.name} · change password, sign out` : ''}
      />
    </Screen>
  );
}

function MoreLink({
  to,
  icon: Icon,
  title,
  sub,
}: {
  to: string;
  icon: typeof Users;
  title: string;
  sub: string;
}) {
  return (
    <Link to={to} className="flex min-h-16 items-center gap-3.5 border-b py-3">
      <span className="flex size-11 items-center justify-center rounded-xl bg-muted">
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-semibold">{title}</span>
        <span className="block truncate text-sm text-muted-foreground">{sub}</span>
      </span>
      <ChevronRight className="size-5 text-muted-foreground" />
    </Link>
  );
}

/* -------------------------------------------------------------------------- */
/* Categories (owner)                                                           */
/* -------------------------------------------------------------------------- */

export function CategoriesPage() {
  const list = useListState();
  const categories = useCategories({ page: list.page, pageSize: 100, status: 'all' } as Parameters<
    typeof useCategories
  >[0]);
  const [editing, setEditing] = useState<CategoryDto | 'new' | null>(null);

  return (
    <Screen>
      <PageTitle
        title="Categories"
        back={{ to: '/more', label: 'More' }}
        action={
          <BigButton className="h-11 w-auto px-4 text-[15px]" onClick={() => setEditing('new')}>
            <Plus className="size-4" /> New
          </BigButton>
        }
      />
      {categories.isPending ? <Loading /> : null}
      <ErrorText>{categories.isError ? errorMessage(categories.error) : null}</ErrorText>
      {categories.data?.items.length === 0 ? <Empty title="No categories yet" /> : null}
      {categories.data?.items.map((category) => (
        <ListRow
          key={category.id}
          onClick={() => setEditing(category)}
          title={category.name}
          sub={`${plural(category.productCount, 'product')}${category.isActive ? '' : ' · hidden when adding products'}`}
          trailing={<ChevronRight className="size-5 text-muted-foreground" />}
        />
      ))}
      <CategorySheet
        key={editing === null ? 'closed' : editing === 'new' ? 'new' : editing.id}
        category={editing}
        onClose={() => setEditing(null)}
      />
    </Screen>
  );
}

function CategorySheet({
  category,
  onClose,
}: {
  category: CategoryDto | 'new' | null;
  onClose: () => void;
}) {
  const existing = category && category !== 'new' ? category : null;
  const [name, setName] = useState(existing?.name ?? '');
  const [isActive, setIsActive] = useState(existing?.isActive ?? true);
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const mutation = existing ? update : create;

  function save() {
    const onSuccess = () => {
      toast.add({
        title: existing ? 'Category saved' : 'Category added',
        type: 'success',
        timeout: 2500,
      });
      onClose();
    };
    if (existing) update.mutate({ id: existing.id, name: name.trim(), isActive }, { onSuccess });
    else create.mutate({ name: name.trim() }, { onSuccess });
  }

  return (
    <BottomSheet
      open={category !== null}
      onOpenChange={(open) => !open && onClose()}
      title={existing ? 'Edit category' : 'New category'}
    >
      <FieldLabel htmlFor="category-name">Name</FieldLabel>
      <TextInput
        id="category-name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="For example Kurtas"
      />
      {existing ? (
        <label className="mt-5 flex items-center gap-4">
          <span className="flex-1">
            <span className="block font-semibold">Show when adding products</span>
            <span className="text-sm text-muted-foreground">
              Products already in it are not affected.
            </span>
          </span>
          <Switch checked={isActive} onCheckedChange={setIsActive} />
        </label>
      ) : null}
      <ErrorText>{mutation.isError ? errorMessage(mutation.error) : null}</ErrorText>
      <BigButton
        className="mt-6"
        busy={mutation.isPending}
        disabled={name.trim().length < 2}
        onClick={save}
      >
        Save
      </BigButton>
    </BottomSheet>
  );
}

/* -------------------------------------------------------------------------- */
/* Staff (owner)                                                                */
/* -------------------------------------------------------------------------- */

const WORDS = [
  'Blue',
  'Green',
  'Shirt',
  'Silk',
  'Cotton',
  'Kurta',
  'Sunny',
  'River',
  'Mango',
  'Tiger',
];

/** Easy to read out and type on a phone, and strong enough for the password rules. */
function temporaryPassword(): string {
  const pick = () => WORDS[Math.floor(Math.random() * WORDS.length)] as string;
  const digits = String(Math.floor(1000 + Math.random() * 9000));
  return `${pick()}-${pick().toLowerCase()}-${digits}`;
}

export function StaffPage() {
  const { user: me } = useAuth();
  const list = useListState();
  const users = useUsers({ pageSize: 100, status: 'all' }, list);
  const [open, setOpen] = useState<UserDto | 'new' | null>(null);

  return (
    <Screen>
      <PageTitle
        title="Staff"
        back={{ to: '/more', label: 'More' }}
        action={
          <BigButton className="h-11 w-auto px-4 text-[15px]" onClick={() => setOpen('new')}>
            <Plus className="size-4" /> Add
          </BigButton>
        }
      />
      {users.isPending ? <Loading /> : null}
      <ErrorText>{users.isError ? errorMessage(users.error) : null}</ErrorText>
      {users.data?.items.map((person) => (
        <ListRow
          key={person.id}
          onClick={() => setOpen(person)}
          title={`${person.name}${person.id === me?.id ? ' (you)' : ''}`}
          sub={[
            person.role === 'ADMIN' ? 'Owner' : 'Staff',
            person.isActive ? null : 'Cannot sign in',
            person.mustChangePassword ? 'Temporary password' : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          trailing={<ChevronRight className="size-5 text-muted-foreground" />}
        />
      ))}
      {open === 'new' ? (
        <AddStaffSheet onClose={() => setOpen(null)} />
      ) : (
        <PersonSheet
          key={open?.id ?? 'closed'}
          person={open}
          isMe={open?.id === me?.id}
          onClose={() => setOpen(null)}
        />
      )}
    </Screen>
  );
}

function PersonSheet({
  person,
  isMe,
  onClose,
}: {
  person: UserDto | null;
  isMe: boolean;
  onClose: () => void;
}) {
  const update = useUpdateUser();
  const reset = useResetPassword();
  const [issued, setIssued] = useState<string | null>(null);

  function change(input: { role?: 'ADMIN' | 'STAFF'; isActive?: boolean }) {
    if (!person) return;
    update.mutate(
      { id: person.id, ...input },
      {
        onSuccess: () => toast.add({ title: 'Saved', type: 'success', timeout: 2000 }),
        onSettled: onClose,
      },
    );
  }

  return (
    <BottomSheet
      open={person !== null}
      onOpenChange={(open) => !open && onClose()}
      title={person?.name ?? ''}
      description={person?.email}
    >
      {person ? (
        <>
          {issued ? (
            <Card className="mt-4">
              <p className="text-sm text-muted-foreground">
                New temporary password. Tell {person.name.split(' ')[0]} now, it is only shown once.
              </p>
              <p className="mt-2 font-mono text-2xl font-bold tracking-wide">{issued}</p>
            </Card>
          ) : null}
          <h3 className="mt-4 mb-2 text-sm font-semibold text-muted-foreground">Role</h3>
          <div className="flex gap-2.5">
            <Option
              className="flex-1"
              selected={person.role === 'STAFF'}
              disabled={isMe || update.isPending}
              onClick={() => change({ role: 'STAFF' })}
              label="Staff"
              hint="Sell and receive"
            />
            <Option
              className="flex-1"
              selected={person.role === 'ADMIN'}
              disabled={isMe || update.isPending}
              onClick={() => change({ role: 'ADMIN' })}
              label="Owner"
              hint="Sees money, edits all"
            />
          </div>
          {!isMe ? (
            <label className="mt-5 flex items-center gap-4">
              <span className="flex-1">
                <span className="block font-semibold">Can sign in</span>
                <span className="text-sm text-muted-foreground">
                  Turn off when someone leaves. Their sales stay in Activity.
                </span>
              </span>
              <Switch
                checked={person.isActive}
                disabled={update.isPending}
                onCheckedChange={(isActive) => change({ isActive })}
              />
            </label>
          ) : null}
          <ErrorText>
            {update.isError
              ? errorMessage(update.error)
              : reset.isError
                ? errorMessage(reset.error)
                : null}
          </ErrorText>
          {person.hasPassword && !isMe && !issued ? (
            <BigButton
              variant="outline"
              className="mt-6"
              busy={reset.isPending}
              onClick={() =>
                reset.mutate(person.id, { onSuccess: (data) => setIssued(data.temporaryPassword) })
              }
            >
              Reset password
            </BigButton>
          ) : null}
          <BigButton className="mt-2.5" onClick={onClose}>
            Done
          </BigButton>
        </>
      ) : null}
    </BottomSheet>
  );
}

function AddStaffSheet({ onClose }: { onClose: () => void }) {
  const create = useCreateUser();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'STAFF' | 'ADMIN'>('STAFF');
  const [password] = useState(temporaryPassword);
  const [saved, setSaved] = useState(false);

  return (
    <BottomSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={saved ? 'Staff added' : 'Add staff'}
    >
      {saved ? (
        <>
          <p className="mt-2 text-[17px]">
            {name.trim()} can sign in with {email.trim()} and this password. They will be asked to
            change it.
          </p>
          <Card className="mt-4">
            <p className="font-mono text-2xl font-bold tracking-wide">{password}</p>
          </Card>
          <BigButton className="mt-6" onClick={onClose}>
            Done
          </BigButton>
        </>
      ) : (
        <>
          <FieldLabel htmlFor="staff-name">Name</FieldLabel>
          <TextInput
            id="staff-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="off"
          />
          <FieldLabel htmlFor="staff-email">Email</FieldLabel>
          <TextInput
            id="staff-email"
            type="email"
            inputMode="email"
            autoComplete="off"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <h3 className="mt-4 mb-2 text-sm font-semibold text-muted-foreground">Role</h3>
          <div className="flex gap-2.5">
            <Option
              className="flex-1"
              selected={role === 'STAFF'}
              onClick={() => setRole('STAFF')}
              label="Staff"
              hint="Sell and receive"
            />
            <Option
              className="flex-1"
              selected={role === 'ADMIN'}
              onClick={() => setRole('ADMIN')}
              label="Owner"
              hint="Sees money, edits all"
            />
          </div>
          <FieldLabel>Temporary password</FieldLabel>
          <p className="font-mono text-xl font-bold">{password}</p>
          <ErrorText>{create.isError ? errorMessage(create.error) : null}</ErrorText>
          <BigButton
            className="mt-6"
            busy={create.isPending}
            disabled={name.trim().length < 2 || !email.includes('@')}
            onClick={() =>
              create.mutate(
                { name: name.trim(), email: email.trim(), password, role },
                { onSuccess: () => setSaved(true) },
              )
            }
          >
            Add {role === 'ADMIN' ? 'owner' : 'staff'}
          </BigButton>
        </>
      )}
    </BottomSheet>
  );
}
