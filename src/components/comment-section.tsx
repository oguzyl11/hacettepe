"use client";

import { LocaleLink as Link } from "@/components/locale-link";
import { signInHref } from "@/lib/locale";
import { addComment, deleteComment } from "@/app/actions/comment";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { ListingComment } from "@/lib/listings";
import { formatDate } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/context";
import type { ItemStatus } from "@prisma/client";

export function CommentSection({
  itemId,
  comments,
  mode,
  viewerId,
  ownerId,
  status,
}: {
  itemId: string;
  comments: ListingComment[];
  mode: "ready" | "signin" | "offline";
  viewerId: string | null;
  ownerId: string;
  status: ItemStatus;
}) {
  const { t, locale } = useTranslation();

  return (
    <section className="space-y-5">
      <h2 className="text-lg font-semibold text-[#0b1c30]">{t.itemDetail.messages}</h2>
      {comments.length === 0 ? (
        <p className="text-sm text-[#59413e]">{t.itemDetail.noMessages}</p>
      ) : (
        <ul className="space-y-3">
          {comments.map((comment) => {
            const initial = comment.authorName.slice(0, 1).toLocaleUpperCase("tr");
            const fromOwner = comment.authorId === ownerId;
            return (
              <li key={comment.id} className="rounded-xl bg-[#eff4ff]/70 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8d706d]">
                  <span className="inline-flex items-center gap-2">
                    <span className="grid size-8 place-items-center rounded-full bg-[#991b1b] text-xs font-bold text-white sm:size-9">
                      {initial}
                    </span>
                    <Link
                      href={`/profil/${comment.authorId}`}
                      className="font-semibold text-[#0b1c30] hover:text-[#760009]"
                    >
                      {comment.authorName}
                    </Link>
                    {fromOwner ? (
                      <span className="rounded bg-[#760009] px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {t.itemDetail.owner}
                      </span>
                    ) : null}
                  </span>
                  <time dateTime={comment.createdAt}>
                    {formatDate(comment.createdAt, locale)}
                  </time>
                </div>
                <p className="mt-2 pl-10 text-sm leading-6 text-[#0b1c30] sm:pl-11">
                  {comment.body}
                </p>
                {viewerId === comment.authorId ? (
                  <div className="mt-3 pl-10 sm:pl-11">
                    <form action={deleteComment}>
                      <input type="hidden" name="commentId" value={comment.id} />
                      <input type="hidden" name="itemId" value={itemId} />
                      <Button type="submit" size="sm" variant="outline">
                        {t.itemDetail.deleteMessage}
                      </Button>
                    </form>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {mode === "ready" && status === "ACTIVE" ? (
        <form action={addComment} className="space-y-3">
          <input type="hidden" name="itemId" value={itemId} />
          <Textarea
            name="body"
            required
            minLength={2}
            maxLength={1000}
            placeholder={t.itemDetail.messagePlaceholder}
          />
          <Button type="submit">{t.itemDetail.sendMessage}</Button>
        </form>
      ) : null}

      {mode === "signin" && status === "ACTIVE" ? (
        <Button asChild variant="outline">
          <Link href={signInHref(locale, `/ilan/${itemId}`)}>
            {t.itemDetail.signInToMessage}
          </Link>
        </Button>
      ) : null}
    </section>
  );
}
