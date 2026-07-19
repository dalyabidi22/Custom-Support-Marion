import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  View,
} from "react-native";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { Stack } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Text } from "@/components/ui/text";
import { ChatAvatar } from "@/components/chat-avatar";
import { ChatInput } from "@/components/chat-input";
import { MessageBubble } from "@/components/message-bubble";
import { TypingIndicator } from "@/components/typing-indicator";
import { client } from "@/lib/api";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: { documentId: string; title: string; content: string }[];
};

export default function ChatScreen() {
  
  const queryClient = useQueryClient();
  const listRef = useRef<FlashListRef<Message>>(null);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [messages, setMessages] = useState<Message[]>([]);

  const conversations = useQuery({
    queryKey: ["conversations"],
    queryFn: async () => {
      const { data, error } = await client.GET("/conversations");
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (conversationId || !conversations.data) return;
    setConversationId(conversations.data[0]?.id);
  }, [conversationId, conversations.data]);

  const conversation = useQuery({
    queryKey: ["conversation", conversationId],
    queryFn: async () => {
      if (!conversationId) return null;
      const { data, error } = await client.GET("/conversations/{id}", {
        params: { path: { id: conversationId } },
      });
      if (error) throw error;
      return data;
    },
    enabled: !!conversationId,
  });

  const send = useMutation({
    mutationFn: async (message: string) => {
      let activeId = conversationId;

      if (!activeId) {
        const { data: created, error: createError } = await client.POST(
          "/conversations",
          { body: {} },
        );
        if (createError) throw createError;
        activeId = created.id;
        setConversationId(activeId);
      }

      const { data, error } = await client.POST("/conversations/{id}/messages", {
        params: { path: { id: activeId } },
        body: { message },
      });
      if (error) throw error;
      return data;
    },
    onMutate: (message) => {
      setMessages((current) => [
        ...current,
        {
          id: `pending-${Date.now()}`,
          role: "user",
          content: message,
        },
      ]);
    },
    onSuccess: (data) => {
      setMessages((current) => [
        ...current,
        {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: data.answer,
          ...(data.sources.length > 0 ? { sources: data.sources } : {}),
        },
      ]);
      void queryClient.invalidateQueries({ queryKey: ["conversations"] });
      void queryClient.invalidateQueries({
        queryKey: ["conversation", data.conversationId],
      });
    },
  });

  useEffect(() => {
    if (!conversation.data?.messages || send.isPending) return;
    setMessages(
      conversation.data.messages.map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
        ...(message.sources ? { sources: message.sources } : {}),
      })),
    );
  }, [conversation.data, send.isPending]);

  useEffect(() => {
    if (messages.length === 0) return;
    const timer = setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: false });
    }, 50);
    return () => clearTimeout(timer);
  }, [messages.length]);

  const isLoading = conversations.isLoading || (!!conversationId && conversation.isLoading);

  if (isLoading) {
    return (
      <>
        <Stack.Screen options={{ title: "New Message" }} />
        <View className="flex-1 items-center justify-center bg-[#F2F2F7]">
          <ActivityIndicator color="#007AFF" />
        </View>
      </>
    );
  }

  if (conversations.isError || conversation.isError) {
    return (
      <>
        <Stack.Screen options={{ title: "New Message" }} />
        <View className="flex-1 items-center justify-center bg-[#F2F2F7] p-6">
          <Text className="text-center text-[#8E8E93]">
            Could not load messages.
          </Text>
        </View>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: "New Message" }} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1 bg-[#F2F2F7]"
        keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
      >
        <FlashList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerClassName="px-3 py-4"
          contentContainerStyle={messages.length === 0 ? { flexGrow: 1 } : undefined}
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center px-8">
              <ChatAvatar label="Marion" variant="assistant" size="lg" />
              <Text className="mt-4 text-center text-lg font-semibold text-[#1C1C1E]">
                Marion
              </Text>
              <Text className="mt-2 text-center text-[#8E8E93]">
                Ask about orders, deliveries, missing tools, or delivery dates.
              </Text>
            </View>
          }
          renderItem={({ item }) => <MessageBubble message={item} />}
          ListFooterComponent={send.isPending ? <TypingIndicator /> : null}
          onContentSizeChange={() =>
            listRef.current?.scrollToEnd({ animated: true })
          }
        />
        <ChatInput onSend={(text) => send.mutate(text)} loading={send.isPending} />
        {send.isError ? (
          <Text className="px-4 pb-2 text-center text-sm text-red-500">
            Message failed. On a phone, set EXPO_PUBLIC_API_URL to your computer IP.
          </Text>
        ) : null}
      </KeyboardAvoidingView>
    </>
  );
}
