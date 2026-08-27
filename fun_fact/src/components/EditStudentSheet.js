'use client';

import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Loader2, Pencil, AlertTriangle } from 'lucide-react';
import { getCurrentWeekMonday } from '@/app/lib/utils/dates';
import { LICENCE_CLASSES, LICENCE_CLASS_NAMES, DEFAULT_LICENCE_CLASS } from '@/app/lib/constants';

const editStudentSchema = z.object({
  id: z.string()
    .min(1, { message: 'Student ID is required' })
    .regex(/^DR-\d{4,5}-\d{2}$/, {
      message: 'Student ID must be in format DR-XXXX-XX'
    }),
  name: z.string().min(1, { message: 'Name is required' }).max(100),
  email: z.string().email({ message: 'Invalid email address' }),
  phoneNumber: z.string().optional(),
  category: z.enum(LICENCE_CLASSES, { errorMap: () => ({ message: 'Select a licence class' }) }),
});

export default function EditStudentSheet({ student, open, onOpenChange, onSuccess }) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Bookings already made for the current week. Changing a student's class does
  // NOT move these — they stay on the old class's roster — so warn the admin.
  const currentWeekBookings = (() => {
    if (!student?.bookings?.length) return [];
    const weekOf = getCurrentWeekMonday().getTime();
    return student.bookings.filter(
      (b) => b.status !== 'CANCELLED' && new Date(b.weekOf).getTime() === weekOf
    );
  })();

  const form = useForm({
    resolver: zodResolver(editStudentSchema),
    defaultValues: {
      id: '',
      name: '',
      email: '',
      phoneNumber: '',
      category: DEFAULT_LICENCE_CLASS,
    },
  });

  // Reset form when student changes
  useEffect(() => {
    if (student && open) {
      form.reset({
        id: student.id || '',
        name: student.name || '',
        email: student.email || '',
        phoneNumber: student.phoneNumber || '',
        category: student.category || DEFAULT_LICENCE_CLASS,
      });
    }
  }, [student, open, form]);

  const onSubmit = async (data) => {
    if (!student) return;
    try {
      setIsSubmitting(true);
      const response = await axios.patch(`/api/instructor/students/${student.id}`, data);
      toast.success('Student updated successfully');
      if (typeof onSuccess === 'function') {
        onSuccess(response.data.student);
      }
      onOpenChange(false);
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to update student';
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Pencil className="w-5 h-5 text-blue-600" />
            Edit Student
          </SheetTitle>
          <SheetDescription>
            {student?.id} — Update student details
          </SheetDescription>
        </SheetHeader>

        <div className="py-4">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="mx-8 space-y-6">
              <FormField
                control={form.control}
                name="id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Student ID*</FormLabel>
                    <FormControl>
                      <Input placeholder="DR-XXXX-XX" {...field} disabled={isSubmitting} />
                    </FormControl>
                    <FormDescription>
                      Format: DR-1234-56
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Full Name*</FormLabel>
                    <FormControl>
                      <Input placeholder="Full Name" {...field} disabled={isSubmitting} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email Address*</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="email@example.com"
                        {...field}
                        disabled={isSubmitting}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="phoneNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone Number</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="+254 7XX XXX XXX"
                        {...field}
                        disabled={isSubmitting}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Licence Class*</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value} disabled={isSubmitting}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select licence class" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {LICENCE_CLASSES.map((c) => (
                          <SelectItem key={c} value={c}>{LICENCE_CLASS_NAMES[c]}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      Changing this switches which sessions the student can book.
                    </FormDescription>
                    <FormMessage />
                    {field.value !== student?.category && currentWeekBookings.length > 0 && (
                      <div className="mt-2 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                        <div>
                          <span className="font-medium">
                            This student has {currentWeekBookings.length} booking
                            {currentWeekBookings.length !== 1 ? 's' : ''} this week in class {student?.category}.
                          </span>{' '}
                          Changing their class won&apos;t move those bookings — they&apos;ll stay on the
                          class {student?.category} roster. Cancel and re-book them if they should sit
                          with class {field.value}.
                        </div>
                      </div>
                    )}
                  </FormItem>
                )}
              />

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  'Save Changes'
                )}
              </Button>
            </form>
          </Form>
        </div>
      </SheetContent>
    </Sheet>
  );
}
